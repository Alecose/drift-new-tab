import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";
import { checkEmbeddable } from "@/lib/market.functions";
import { faviconFor, hostOf } from "@/lib/site-utils";
import type { Widget } from "@/lib/dashboard-types";

export function EmbedWidget({ widget }: { widget: Widget }) {
  const checkFn = useServerFn(checkEmbeddable);
  const url = widget.config.url;
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const { data } = useQuery({
    queryKey: ["embeddable", url],
    queryFn: () => checkFn({ data: { url: url! } }),
    enabled: Boolean(url),
    staleTime: 30 * 60_000,
    retry: 0,
  });

  const loadedRef = useRef(loaded);
  loadedRef.current = loaded;

  // Reset the attempt whenever the URL changes, then give the frame a moment
  // to paint before falling back to the shortcut card.
  useEffect(() => {
    setFailed(false);
    setLoaded(false);
    if (!url) return;
    const t = setTimeout(() => setFailed((f) => (loadedRef.current ? f : true)), 6000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  if (!url) {
    return (
      <div className="flex h-full items-center justify-center px-2 text-sm text-on-media-muted text-shadow-media">
        Paste a website URL in widget settings.
      </div>
    );
  }

  const blocked = failed && !loaded && data?.embeddable === false;

  if (!blocked) {
    return (
      <div className="relative h-full w-full">
        <iframe
          src={url}
          title={widget.config.title ?? data?.title ?? hostOf(url)}
          onLoad={() => setLoaded(true)}
          className="h-full w-full rounded-xl border-0 bg-background"
          referrerPolicy="no-referrer-when-downgrade"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
        />
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          aria-label="Open site in a new tab"
          className="glass-surface absolute right-2 top-2 rounded-full p-1.5 text-on-media opacity-0 transition-opacity hover:scale-110 group-hover:opacity-100"
        >
          <ExternalLink className="size-3.5" />
        </a>
      </div>
    );
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="group/link flex h-full flex-col items-center justify-center gap-3 rounded-xl px-4 text-center text-shadow-media transition-transform duration-300 hover:scale-[1.02]"
    >
      <img
        src={faviconFor(url)}
        alt=""
        width={40}
        height={40}
        className="size-10 rounded-xl"
        loading="lazy"
      />
      <div>
        <div className="text-[1em] font-medium text-on-media">
          {widget.config.title ?? data?.title ?? hostOf(url)}
        </div>
        <div className="mt-0.5 flex items-center justify-center gap-1 text-[0.72rem] text-on-media-muted">
          <ExternalLink className="size-3" />
          This site blocks embedding — opens in a new tab
        </div>
      </div>
    </a>
  );
}
