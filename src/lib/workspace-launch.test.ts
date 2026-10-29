/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { normalizeWorkspaceUrl, planWorkspaceLaunch } from "./workspace-launch";

const settings = { skipAlreadyOpen: true, confirmThreshold: 10 };
const urls = (count: number) => Array.from({ length: count }, (_, i) => `https://site${i}.com/`);

describe("workspace URL planning", () => {
  test("keeps saved order and supports HTTP and HTTPS", () => {
    expect(planWorkspaceLaunch(["https://b.com", "http://a.com"], [], settings).urls).toEqual([
      "https://b.com/",
      "http://a.com/",
    ]);
  });
  test("deduplicates trailing slash variants inside a workspace", () => {
    expect(
      planWorkspaceLaunch(["https://a.com/path/", "https://a.com/path"], [], settings).urls,
    ).toEqual(["https://a.com/path/"]);
  });
  test("normalizes hostname, default port and trailing slash for comparison", () => {
    expect(normalizeWorkspaceUrl("HTTPS://A.COM:443/path/")).toBe("https://a.com/path");
  });
  test("rejects invalid URLs and non-HTTP protocols", () => {
    expect(
      planWorkspaceLaunch(
        ["bad", "javascript:alert(1)", "ftp://a.com", "https://", "https://a.com"],
        [],
        settings,
      ).urls,
    ).toEqual(["https://a.com/"]);
  });
  test("skips current-window already-open websites", () => {
    expect(
      planWorkspaceLaunch(
        ["https://a.com/path", "https://b.com"],
        ["https://a.com/path/"],
        settings,
      ).urls,
    ).toEqual(["https://b.com/"]);
  });
  test("skip disabled keeps duplicates and already-open URLs", () => {
    expect(
      planWorkspaceLaunch(["https://a.com", "https://a.com/"], ["https://a.com/"], {
        ...settings,
        skipAlreadyOpen: false,
      }).urls,
    ).toHaveLength(2);
  });
  test("empty workspace has no confirmation", () => {
    expect(planWorkspaceLaunch([], [], settings)).toEqual({
      urls: [],
      requiresConfirmation: false,
    });
  });
  test("all invalid or already-open produces no tabs", () => {
    expect(
      planWorkspaceLaunch(["invalid", "https://a.com"], ["https://a.com/"], settings).urls,
    ).toEqual([]);
  });
  test("9 eligible tabs need no confirmation", () => {
    expect(planWorkspaceLaunch(urls(9), [], settings).requiresConfirmation).toBe(false);
  });
  test("10 eligible tabs need confirmation", () => {
    expect(planWorkspaceLaunch(urls(10), [], settings).requiresConfirmation).toBe(true);
  });
  test("confirmation is calculated after all filtering", () => {
    expect(
      planWorkspaceLaunch(
        [...urls(10), "invalid", "https://site0.com"],
        ["https://site9.com"],
        settings,
      ),
    ).toEqual({ urls: urls(9), requiresConfirmation: false });
  });
  test("custom threshold minimum is 2", () => {
    expect(
      planWorkspaceLaunch(urls(1), [], { ...settings, confirmThreshold: 1 }).requiresConfirmation,
    ).toBe(false);
    expect(
      planWorkspaceLaunch(urls(2), [], { ...settings, confirmThreshold: 2 }).requiresConfirmation,
    ).toBe(true);
  });
});
