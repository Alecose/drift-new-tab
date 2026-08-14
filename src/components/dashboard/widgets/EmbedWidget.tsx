import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ExternalLink } from "lucide-react";
import { checkEmbeddable } from "@/lib/market.functions";
import { faviconFor, hostOf } from "@/lib/site-utils";
import type { Widget } from "@/lib/dashboard-types";

export function EmbedWidget({ widget }: { widget: Widget }) {
  const checkFn = useServerFn(checkEmbeddable);
  const url = widget.config.url;

  const { data, isPending } = useQuery({
    queryKey: ["embeddable", url],
    queryFn: () => checkFn({ data: { url: url! } }),
    enabled: Boolean(url),
    staleTime: 30 * 60_000,
    retry: 0,
  });

  if (!url) {
    return (
      <div className="flex h-full items-center justify-center px-2 text-sm text-on-media-muted text-shadow-media">
        Paste a website URL in widget settings.
      </div>
    );
  }

  if (isPending) {
    return (
      <div className="h-full w-full animate-pulse rounded-xl bg-on-media-subtle/30" />
    );
  }

  if (data?.embeddable) {
    return (
      <iframe
        src={url}
        title={data.title ?? hostOf(url)}
        loading="lazy"
        className="h-full w-full rounded-xl border-0 bg-background"
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
      />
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
          Can&apos;t be embedded — opens in a new tab
        </div>
      </div>
    </a>
  );
}
