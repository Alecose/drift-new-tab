import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getFeed } from "@/lib/market.functions";
import type { Widget } from "@/lib/dashboard-types";

export function FeedWidget({ widget }: { widget: Widget }) {
  const feedFn = useServerFn(getFeed);
  const url = widget.config.url;

  const { data, isPending, isError } = useQuery({
    queryKey: ["feed", url],
    queryFn: () => feedFn({ data: { url: url! } }),
    enabled: Boolean(url),
    refetchInterval: 10 * 60_000,
    retry: 1,
  });

  if (!url) {
    return (
      <div className="flex h-full items-center px-2 text-sm text-on-media-muted text-shadow-media">
        Add a feed URL in widget settings.
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col px-1 text-shadow-media">
      <span className="truncate px-1 pb-2 text-[0.65rem] uppercase tracking-[0.2em] text-on-media-muted">
        {widget.config.title ?? data?.title ?? "News"}
      </span>
      <div className="no-scrollbar flex-1 space-y-2 overflow-y-auto px-1">
        {isPending &&
          [0, 1, 2, 3].map((i) => (
            <div key={i} className="h-3 w-full animate-pulse rounded-full bg-on-media-subtle" />
          ))}
        {isError && <p className="text-sm text-on-media-muted">Feed could not be loaded.</p>}
        {data?.items.map((item) => (
          <a
            key={item.link + item.title}
            href={item.link}
            target="_blank"
            rel="noreferrer"
            className="block text-[0.88em] leading-snug text-on-media/90 transition-colors hover:text-on-media"
          >
            {item.title}
          </a>
        ))}
      </div>
    </div>
  );
}
