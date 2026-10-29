/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { launchWorkspace, type WorkspaceTabs } from "./workspace-launch";
import { DEFAULT_WORKSPACE_SETTINGS, sanitizeWorkspaceSettings } from "./workspace-settings";
import { defaultState, STATE_VERSION } from "./dashboard-types";
import { migrateState } from "./use-dashboard";
import { decodeConfig, encodeConfig } from "./config-transfer";
import { readRaw, writeRaw } from "./storage";

function mockTabs(open: string[] = [], fail: string[] = []) {
  const created: Array<{ url: string; windowId: number; active: false }> = [];
  const removed: number[] = [];
  const tabs: WorkspaceTabs = {
    getCurrent: async () => ({ id: 42, windowId: 7 }),
    query: async (query) => {
      expect(query).toEqual({ currentWindow: true });
      return open.map((url) => ({ url, windowId: 7 }));
    },
    create: async (properties) => {
      if (fail.includes(properties.url)) throw new Error("Simulated creation failure");
      created.push(properties);
      return { id: created.length + 100 };
    },
    remove: async (id) => {
      removed.push(id);
    },
  };
  return { tabs, created, removed };
}

describe("workspace launch lifecycle", () => {
  test("cancelled confirmation opens nothing and keeps Drift", async () => {
    const mock = mockTabs();
    let count = 0;
    const result = await launchWorkspace(
      Array.from({ length: 10 }, (_, i) => `https://s${i}.com`),
      DEFAULT_WORKSPACE_SETTINGS,
      {
        tabs: mock.tabs,
        confirm: async (n) => {
          count = n;
          return false;
        },
        beforeClose: async () => true,
      },
    );
    expect(count).toBe(10);
    expect(result.status).toBe("cancelled");
    expect(mock.created).toHaveLength(0);
    expect(mock.removed).toHaveLength(0);
  });
  test("empty workspace keeps Drift", async () => {
    const mock = mockTabs();
    const result = await launchWorkspace([], DEFAULT_WORKSPACE_SETTINGS, {
      tabs: mock.tabs,
      confirm: async () => {
        throw new Error("unexpected confirmation");
      },
      beforeClose: async () => true,
    });
    expect(result.status).toBe("empty");
    expect(mock.removed).toHaveLength(0);
  });
  test("all skipped keeps Drift open", async () => {
    const mock = mockTabs(["https://a.com/"]);
    const result = await launchWorkspace(["https://a.com"], DEFAULT_WORKSPACE_SETTINGS, {
      tabs: mock.tabs,
      confirm: async () => true,
      beforeClose: async () => true,
    });
    expect(result.opened).toBe(0);
    expect(mock.removed).toHaveLength(0);
  });
  test("successful launch opens ordinary tabs in saved order and closes own tab", async () => {
    const mock = mockTabs();
    const waits: number[] = [];
    const result = await launchWorkspace(
      ["https://b.com", "http://a.com"],
      DEFAULT_WORKSPACE_SETTINGS,
      {
        tabs: mock.tabs,
        confirm: async () => {
          throw new Error("unexpected confirmation");
        },
        beforeClose: async () => true,
        wait: async (ms) => {
          waits.push(ms);
        },
      },
    );
    expect(mock.created).toEqual([
      { url: "https://b.com/", windowId: 7, active: false },
      { url: "http://a.com/", windowId: 7, active: false },
    ]);
    expect(waits).toEqual([]);
    expect(mock.removed).toEqual([42]);
    expect(result.closed).toBe(true);
  });
  test("close disabled keeps Drift after successful launch", async () => {
    const mock = mockTabs();
    await launchWorkspace(
      ["https://a.com"],
      { ...DEFAULT_WORKSPACE_SETTINGS, closeAfterLaunching: false },
      { tabs: mock.tabs, confirm: async () => true, beforeClose: async () => true },
    );
    expect(mock.created).toHaveLength(1);
    expect(mock.removed).toHaveLength(0);
  });
  test("configured delay applies only between tab attempts", async () => {
    const mock = mockTabs();
    const waits: number[] = [];
    await launchWorkspace(
      ["https://a.com", "https://b.com", "https://c.com"],
      { ...DEFAULT_WORKSPACE_SETTINGS, delayMs: 300 },
      {
        tabs: mock.tabs,
        confirm: async () => true,
        beforeClose: async () => true,
        wait: async (ms) => {
          waits.push(ms);
        },
      },
    );
    expect(waits).toEqual([300, 300]);
  });
  test("one failed URL does not stop remaining members", async () => {
    const mock = mockTabs([], ["https://a.com/"]);
    const result = await launchWorkspace(
      ["https://a.com", "https://b.com"],
      DEFAULT_WORKSPACE_SETTINGS,
      { tabs: mock.tabs, confirm: async () => true, beforeClose: async () => true },
    );
    expect(result.failed).toBe(1);
    expect(mock.created.map((tab) => tab.url)).toEqual(["https://b.com/"]);
    expect(result.closed).toBe(true);
  });
  test("all failures never close Drift", async () => {
    const mock = mockTabs([], ["https://a.com/"]);
    const result = await launchWorkspace(["https://a.com"], DEFAULT_WORKSPACE_SETTINGS, {
      tabs: mock.tabs,
      confirm: async () => true,
      beforeClose: async () => true,
    });
    expect(result.opened).toBe(0);
    expect(mock.removed).toHaveLength(0);
  });
  test("failed durable save prevents closing Drift", async () => {
    const mock = mockTabs();
    await launchWorkspace(["https://a.com"], DEFAULT_WORKSPACE_SETTINGS, {
      tabs: mock.tabs,
      confirm: async () => true,
      beforeClose: async () => false,
    });
    expect(mock.removed).toHaveLength(0);
  });
  test("website fallback opens no popups", async () => {
    const result = await launchWorkspace(["https://a.com"], DEFAULT_WORKSPACE_SETTINGS, {
      tabs: null,
      confirm: async () => true,
      beforeClose: async () => true,
    });
    expect(result.status).toBe("unsupported");
    expect(result.opened).toBe(0);
  });
});

describe("workspace persistence compatibility", () => {
  test("exact global defaults and state version", () => {
    expect(defaultState().settings.workspaceLaunching).toEqual({
      skipAlreadyOpen: true,
      closeAfterLaunching: true,
      delayMs: 0,
      confirmThreshold: 10,
    });
    expect(STATE_VERSION).toBe(7);
  });
  test("legacy migration preserves every group member and unrelated value", () => {
    const state = defaultState();
    const legacy = JSON.parse(JSON.stringify(state));
    legacy.version = 6;
    delete legacy.settings.workspaceLaunching;
    legacy.settings.fontScale = 1.3;
    legacy.groups = [{ id: "work", name: "Work" }];
    legacy.shortcuts[0].groupId = "work";
    const migrated = migrateState(legacy);
    expect(migrated.groups).toEqual([{ id: "work", name: "Work", isWorkspace: false }]);
    expect(migrated.shortcuts).toEqual(legacy.shortcuts);
    expect(migrated.settings.fontScale).toBe(1.3);
    expect(migrated.widgets.map((w) => w.config)).toEqual(state.widgets.map((w) => w.config));
    expect(migrated.settings.workspaceLaunching).toEqual(DEFAULT_WORKSPACE_SETTINGS);
  });
  test("current DRIFT1 sharing preserves workspace flags and custom settings", async () => {
    const state = defaultState();
    state.groups = [{ id: "work", name: "Work", isWorkspace: true }];
    const first = state.shortcuts[0];
    if (!first) throw new Error("Expected default shortcut");
    first.groupId = "work";
    state.settings.workspaceLaunching = {
      skipAlreadyOpen: false,
      closeAfterLaunching: false,
      delayMs: 250,
      confirmThreshold: 3,
    };
    const code = await encodeConfig(state);
    expect(code.startsWith("DRIFT1.")).toBe(true);
    const decoded = await decodeConfig(code);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    const migrated = migrateState(decoded.payload);
    expect(migrated.groups).toEqual(state.groups);
    expect(migrated.shortcuts).toEqual(
      state.shortcuts.map((s) => ({ ...s, groupId: s.groupId ?? null })),
    );
    expect(migrated.settings.workspaceLaunching).toEqual(state.settings.workspaceLaunching);
  });
  test("numeric preferences enforce valid delay and minimum confirmation 2", () => {
    expect(sanitizeWorkspaceSettings({ delayMs: -1, confirmThreshold: 1 })).toEqual({
      ...DEFAULT_WORKSPACE_SETTINGS,
      confirmThreshold: 2,
    });
    expect(sanitizeWorkspaceSettings({ delayMs: NaN, confirmThreshold: Infinity })).toEqual(
      DEFAULT_WORKSPACE_SETTINGS,
    );
  });
  test("MV3 shared storage round trip preserves workspace configuration", async () => {
    const data: Record<string, unknown> = {};
    const old = Object.getOwnPropertyDescriptor(globalThis, "chrome");
    Object.defineProperty(globalThis, "chrome", {
      configurable: true,
      value: {
        storage: {
          local: {
            get: async () => data,
            set: async (items: Record<string, unknown>) => {
              Object.assign(data, items);
            },
          },
        },
      },
    });
    try {
      const state = defaultState();
      state.groups = [{ id: "work", name: "Work", isWorkspace: true }];
      expect(await writeRaw("workspace-test", JSON.stringify(state))).toBe(true);
      const raw = await readRaw("workspace-test");
      expect(raw).not.toBeNull();
      const migrated = migrateState(JSON.parse(raw ?? "{}"));
      expect(migrated.groups).toEqual(state.groups);
      expect(migrated.settings.workspaceLaunching).toEqual(DEFAULT_WORKSPACE_SETTINGS);
    } finally {
      if (old) Object.defineProperty(globalThis, "chrome", old);
      else Reflect.deleteProperty(globalThis, "chrome");
    }
  });
});
