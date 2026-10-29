import type { WorkspaceSettings } from "./workspace-settings";

function validUrl(input: string): URL | null {
  try {
    const url = new URL(input.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname || url.username || url.password) return null;
    return url;
  } catch {
    return null;
  }
}

/** Comparison only: preserve the original valid URL when opening it. */
export function normalizeWorkspaceUrl(input: string): string | null {
  const url = validUrl(input);
  if (!url) return null;
  url.pathname = url.pathname.replace(/\/+$/, "") || "/";
  return url.toString().replace(/\/(?=[?#]|$)/, "");
}

export function planWorkspaceLaunch(
  memberUrls: string[],
  openUrls: string[],
  settings: Pick<WorkspaceSettings, "skipAlreadyOpen" | "confirmThreshold">,
): { urls: string[]; requiresConfirmation: boolean } {
  const seen = new Set(openUrls.map(normalizeWorkspaceUrl).filter((url) => url !== null));
  const urls: string[] = [];
  for (const input of memberUrls) {
    const url = validUrl(input);
    const key = normalizeWorkspaceUrl(input);
    if (!url || !key) continue;
    if (settings.skipAlreadyOpen && seen.has(key)) continue;
    seen.add(key);
    urls.push(url.toString());
  }
  const threshold = Number.isFinite(settings.confirmThreshold)
    ? Math.max(2, Math.round(settings.confirmThreshold))
    : 10;
  return { urls, requiresConfirmation: urls.length >= threshold };
}

export interface WorkspaceTabs {
  query: (query: {
    currentWindow: true;
  }) => Promise<Array<{ id?: number; windowId?: number; url?: string; pendingUrl?: string }>>;
  getCurrent: () => Promise<{ id?: number; windowId: number } | undefined>;
  create: (properties: {
    url: string;
    windowId: number;
    active: false;
  }) => Promise<{ id?: number }>;
  remove: (id: number) => Promise<void>;
}

export function workspaceTabs(): WorkspaceTabs | null {
  const chrome = (
    globalThis as unknown as { chrome?: { runtime?: { id?: string }; tabs?: WorkspaceTabs } }
  ).chrome;
  const tabs = chrome?.tabs;
  return chrome?.runtime?.id &&
    tabs &&
    typeof tabs.query === "function" &&
    typeof tabs.getCurrent === "function" &&
    typeof tabs.create === "function" &&
    typeof tabs.remove === "function"
    ? tabs
    : null;
}

export interface LaunchDependencies {
  tabs: WorkspaceTabs | null;
  confirm: (count: number) => Promise<boolean>;
  beforeClose: () => Promise<boolean>;
  wait?: (ms: number) => Promise<void>;
}

export type LaunchResult = {
  status: "unsupported" | "empty" | "cancelled" | "complete" | "error";
  opened: number;
  failed: number;
  closed: boolean;
};

/** All side effects are injected, making failures and closure independently testable. */
export async function launchWorkspace(
  memberUrls: string[],
  settings: WorkspaceSettings,
  deps: LaunchDependencies,
): Promise<LaunchResult> {
  const result: LaunchResult = { status: "error", opened: 0, failed: 0, closed: false };
  const tabs = deps.tabs;
  if (!tabs) return { ...result, status: "unsupported" };
  try {
    const current = await tabs.getCurrent();
    if (!current || current.id === undefined) return result;
    const openTabs = settings.skipAlreadyOpen ? await tabs.query({ currentWindow: true }) : [];
    const plan = planWorkspaceLaunch(
      memberUrls,
      openTabs.flatMap((tab) => [tab.url ?? "", tab.pendingUrl ?? ""]),
      settings,
    );
    if (!plan.urls.length) return { ...result, status: "empty" };
    if (plan.requiresConfirmation && !(await deps.confirm(plan.urls.length)))
      return { ...result, status: "cancelled" };
    const wait =
      deps.wait ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
    for (const [index, url] of plan.urls.entries()) {
      if (index > 0 && settings.delayMs > 0) await wait(settings.delayMs);
      try {
        const created = await tabs.create({ url, windowId: current.windowId, active: false });
        if (created.id === undefined) result.failed += 1;
        else result.opened += 1;
      } catch {
        result.failed += 1;
      }
    }
    result.status = "complete";
    if (result.opened > 0 && settings.closeAfterLaunching && (await deps.beforeClose())) {
      try {
        await tabs.remove(current.id);
        result.closed = true;
      } catch {
        /* Keep Drift open if removal fails. */
      }
    }
    return result;
  } catch {
    return result;
  }
}
