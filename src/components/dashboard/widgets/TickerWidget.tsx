import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDownRight, ArrowUpRight, RefreshCw } from "lucide-react";
import { getCryptoQuote, getStockQuote } from "@/lib/market.functions";
import type { Widget } from "@/lib/dashboard-types";
import { cn } from "@/lib/utils";

const fmt = (n: number) =>
  n >= 1000
    ? n.toLocaleString("en-US", { maximumFractionDigits: 0 })
    : n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: n < 1 ? 4 : 2 });

export function TickerWidget({ widget }: { widget: Widget }) {
  const isCrypto = widget.type === "crypto";
  const stockFn = useServerFn(getStockQuote);
  const cryptoFn = useServerFn(getCryptoQuote);
  const raw = isCrypto ? widget.config.coin : widget.config.symbol;
  const key = (raw ?? "").trim();

  const { data, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: ["quote", widget.type, key.toLowerCase()],
    queryFn: () =>
      isCrypto ? cryptoFn({ data: { coin: key } }) : stockFn({ data: { symbol: key } }),
    enabled: key.length > 0,
    refetchInterval: 60_000,
    retry: 2,
    retryDelay: (attempt) => 800 * 2 ** attempt,
  });

  const label = isCrypto ? key.replace(/-/g, " ") : key.toUpperCase();

  // Empty state — no symbol picked yet.
  if (!key) {
    return (
      <div className="flex h-full flex-col justify-center px-2 text-shadow-media">
        <span className="text-[0.7rem] uppercase tracking-[0.18em] text-on-media-muted">
          {isCrypto ? "Crypto" : "Stock"}
        </span>
        <span className="text-sm text-on-media-muted">
          Open options to pick a {isCrypto ? "coin" : "symbol"}
        </span>
      </div>
    );
  }

  if (isPending) {
    return (
      <div className="flex h-full flex-col justify-center gap-2 px-2">
        <div className="h-3 w-16 animate-pulse rounded-full bg-on-media-subtle" />
        <div className="h-5 w-24 animate-pulse rounded-full bg-on-media-subtle" />
        <div className="h-3 w-12 animate-pulse rounded-full bg-on-media-subtle" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex h-full flex-col justify-center px-2 text-shadow-media">
        <span className="truncate text-[0.7rem] uppercase tracking-[0.18em] text-on-media-muted">
          {label}
        </span>
        <span className="text-sm text-on-media-muted">Price unavailable</span>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-1 flex w-fit items-center gap-1 text-[0.72rem] text-on-media-muted underline-offset-2 transition-opacity hover:opacity-80 hover:underline"
        >
          <RefreshCw className={cn("size-3", isFetching && "animate-spin")} />
          Retry
        </button>
      </div>
    );
  }

  const up = data.changePercent >= 0;

  return (
    <div className="flex h-full flex-col justify-center px-2 text-shadow-media">
      <span className="truncate text-[0.68rem] font-medium uppercase tracking-[0.2em] text-on-media-muted">
        {isCrypto ? (data.name || label) : data.symbol}
      </span>
      <span className="font-display text-[1.7em] leading-tight tracking-tight">
        {data.currency === "USD" ? "$" : ""}
        {fmt(data.price)}
      </span>
      <span
        className={cn(
          "flex items-center gap-1 text-[0.78rem] font-medium tabular-nums",
          up ? "text-up" : "text-down",
        )}
      >
        {up ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
        {up ? "+" : ""}
        {data.changePercent.toFixed(2)}%
        <span className="text-on-media-muted">{isCrypto ? "24h" : "today"}</span>
      </span>
    </div>
  );
}

