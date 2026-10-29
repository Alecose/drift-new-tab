// Shared persistence layer for both the website and the MV3 extension.
//
// - In the extension, chrome.storage.local is the source of truth: it survives
//   extension reloads/updates and is shared across every new-tab page.
// - On the website (and as an extension fallback), window.localStorage is used.
// - Legacy data written straight to localStorage is migrated on first read and
//   never deleted, so nothing a user already saved can be lost.

type ChromeStorageArea = {
  get: (keys: string[]) => Promise<Record<string, unknown>>;
  set: (items: Record<string, unknown>) => Promise<void>;
};

function chromeArea(): ChromeStorageArea | null {
  const g = globalThis as unknown as {
    chrome?: { storage?: { local?: ChromeStorageArea } };
  };
  const area = g.chrome?.storage?.local;
  if (!area || typeof area.get !== "function" || typeof area.set !== "function") return null;
  return area;
}

function localArea(): Storage | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Read a JSON string for `key`, migrating legacy localStorage data when needed. */
export async function readRaw(key: string): Promise<string | null> {
  const area = chromeArea();
  const ls = localArea();

  if (area) {
    try {
      const got = await area.get([key]);
      const value = got[key];
      if (typeof value === "string") return value;
    } catch {
      /* fall through to localStorage */
    }
    // Migration: earlier builds wrote only to localStorage.
    const legacy = ls?.getItem(key) ?? null;
    if (legacy != null) {
      try {
        const current = await area.get([key]);
        if (typeof current[key] === "string") return current[key];
        await area.set({ [key]: legacy });
      } catch {
        /* keep the legacy copy as-is */
      }
      return legacy;
    }
    return null;
  }

  return ls?.getItem(key) ?? null;
}

/** Write a JSON string for `key`. Resolves false when nothing could be stored. */
export async function writeRaw(key: string, value: string): Promise<boolean> {
  const area = chromeArea();
  const ls = localArea();
  let ok = false;

  if (area) {
    try {
      await area.set({ [key]: value });
      ok = true;
    } catch {
      ok = false;
    }
  }

  // Mirror to localStorage too: cheap, and keeps a recoverable copy.
  try {
    ls?.setItem(key, value);
    ok = ok || ls != null;
  } catch {
    /* quota exceeded or unavailable */
  }

  return ok;
}

/** Remove a single Drift key. Only the keys Drift owns are ever touched. */
export async function removeRaw(key: string): Promise<void> {
  const g = globalThis as unknown as {
    chrome?: { storage?: { local?: { remove?: (keys: string[]) => Promise<void> } } };
  };
  const area = g.chrome?.storage?.local;
  if (area && typeof area.remove === "function") {
    try {
      await area.remove([key]);
    } catch {
      /* ignore: the default state is written back right after */
    }
  }
  try {
    localArea()?.removeItem(key);
  } catch {
    /* ignore */
  }
}

/**
 * Watch a Drift key for writes made by *other* pages (another new tab, another
 * window). Returns an unsubscribe function.
 *
 * - Extension: chrome.storage.onChanged fires in every new-tab page.
 * - Website: the `storage` event fires in every other tab of the same origin.
 */
export function subscribeRaw(key: string, onChange: (value: string | null) => void): () => void {
  const cleanups: Array<() => void> = [];

  const g = globalThis as unknown as {
    chrome?: {
      storage?: {
        onChanged?: {
          addListener: (fn: (changes: Record<string, unknown>, area: string) => void) => void;
          removeListener: (fn: (changes: Record<string, unknown>, area: string) => void) => void;
        };
      };
    };
  };
  const onChanged = g.chrome?.storage?.onChanged;
  if (onChanged && typeof onChanged.addListener === "function") {
    const listener = (changes: Record<string, unknown>, area: string) => {
      if (area !== "local" || !(key in changes)) return;
      const next = (changes[key] as { newValue?: unknown } | undefined)?.newValue;
      onChange(typeof next === "string" ? next : null);
    };
    onChanged.addListener(listener);
    cleanups.push(() => onChanged.removeListener(listener));
  }

  if (typeof window !== "undefined") {
    const listener = (e: StorageEvent) => {
      if (e.key !== null && e.key !== key) return;
      onChange(e.newValue);
    };
    window.addEventListener("storage", listener);
    cleanups.push(() => window.removeEventListener("storage", listener));
  }

  return () => cleanups.forEach((fn) => fn());
}
