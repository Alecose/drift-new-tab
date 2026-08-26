import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { ExternalLink, ShieldAlert } from "lucide-react";
import { checkEmbeddable } from "@/lib/market.functions";
import { faviconFor, hostOf, normalizeHttpsUrl } from "@/lib/site-utils";
import type { Widget } from "@/lib/dashboard-types";

/**
 * Standalone "Website" widget. It renders a remote page inside a sandboxed
 * iframe scoped to this widget only — never the Drift app itself — and falls
 * back to a domain card when the site refuses to be framed.
 * The iframe is sandboxed so the remote page has no access to extension APIs.
 */
const SANDBOX = "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox";

/**
 * Pasted HTML runs in an opaque-origin sandbox (no allow-same-origin), so it
 * cannot touch Drift's storage, cookies or extension APIs.
 */
const HTML_SANDBOX = "allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox";

function htmlDocument(html: string): string {
  return `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;height:100%;background:transparent;color:#fff;font:14px/1.5 system-ui,sans-serif;overflow:auto}
img,video,iframe{max-width:100%}a{color:inherit}</style></head><body>${html}</body></html>`;
}

export function EmbedWidget({ widget }: { widget: Widget }) {
  const checkFn = useServerFn(checkEmbeddable);
  const html = widget.config.html?.trim() ?? "";
  const raw = widget.config.url ?? "";
  const url = normalizeHttpsUrl(raw);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [force, setForce] = useState(false);

  const { data, isPending } = useQuery({
    queryKey: ["embeddable", url],
    queryFn: () => checkFn({ data: { url } }),
    enabled: Boolean(url) && !html,
    staleTime: 30 * 60_000,
    retry: 0,
  });

  const loadedRef = useRef(loaded);
  loadedRef.current = loaded;

  useEffect(() => {
    setFailed(false);
    setLoaded(false);
    setForce(false);
    if (!url) return;
    const t = setTimeout(() => setFailed((f) => (loadedRef.current ? f : true)), 8000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  // Pasted HTML / embed code takes precedence over the URL path.
  if (html) {
    return (
      <iframe
        title={widget.config.title ?? "Embedded content"}
        srcDoc={htmlDocument(html)}
        className="h-full w-full rounded-xl border-0 bg-transparent"
        sandbox={HTML_SANDBOX}
        referrerPolicy="no-referrer"
        allow="fullscreen; autoplay; clipboard-write; encrypted-media; picture-in-picture"
      />
    );
  }

  if (!url) {
    return (
      <div className="flex h-full items-center justify-center px-3 text-center text-sm text-on-media-muted text-shadow-media">
        {raw
          ? "That doesn’t look like a valid https:// website address."
          : "Paste an https:// website URL in widget settings."}
      </div>
    );
  }

  const host = hostOf(url);
  const title = widget.config.title ?? data?.title ?? host;
  const knownBlocked = data?.embeddable === false;
  const showFrame = force || (!knownBlocked && !(failed && !loaded));

  if (isPending && !force) {
    return (
      <div className="flex h-full items-center justify-center px-2 text-[0.78rem] text-on-media-muted text-shadow-media">
        Loading {host}…
      </div>
    );
  }

  if (showFrame) {
    return (
      <div className="relative h-full w-full">
        <iframe
          key={url}
          src={url}
          title={title}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className="h-full w-full rounded-xl border-0 bg-background"
          sandbox={SANDBOX}
          referrerPolicy="no-referrer"
          loading="lazy"
          allow="fullscreen"
        />
        <a
          href={url}
          target="_blank"
          rel="noreferrer noopener"
          aria-label={`Open ${host} in a new tab`}
          className="glass-surface absolute right-2 top-2 rounded-full p-1.5 text-on-media opacity-0 transition-opacity hover:scale-110 group-hover:opacity-100"
        >
          <ExternalLink className="size-3.5" />
        </a>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 rounded-xl px-4 text-center text-shadow-media">
      <img
        src={faviconFor(url)}
        alt=""
        width={40}
        height={40}
        className="size-10 rounded-xl"
        loading="lazy"
      />
      <div className="text-[1em] font-medium text-on-media">{title}</div>
      <div className="text-[0.72rem] text-on-media-muted">{host}</div>
      <div className="flex items-center justify-center gap-1 text-[0.7rem] text-on-media-muted">
        <ShieldAlert className="size-3 shrink-0" />
        This site blocks embedding (CSP / X-Frame-Options)
      </div>
      <div className="mt-1 flex items-center gap-2">
        <a
          href={url}
          target="_blank"
          rel="noreferrer noopener"
          className="glass-surface flex items-center gap-1.5 rounded-full px-3 py-1 text-[0.72rem] text-on-media transition-transform hover:scale-105"
        >
          <ExternalLink className="size-3" />
          Open Website
        </a>
        <button
          type="button"
          onClick={() => {
            setForce(true);
            setFailed(false);
          }}
          className="rounded-full px-2 py-1 text-[0.68rem] text-on-media-muted underline-offset-2 transition-colors hover:text-on-media hover:underline"
        >
          Try anyway
        </button>
      </div>
    </div>
  );
}
