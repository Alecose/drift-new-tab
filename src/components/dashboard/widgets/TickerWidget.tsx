import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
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
  const key = isCrypto ? (widget.config.coin ?? "bitcoin") : (widget.config.symbol ?? "AAPL");

  const { data, isPending, isError } = useQuery({
    queryKey: ["quote", widget.type, key],
    queryFn: () =>
      isCrypto ? cryptoFn({ data: { coin: key } }) : stockFn({ data: { symbol: key } }),
    refetchInterval: 60_000,
    retry: 1,
  });

  const label = isCrypto ? key.replace(/-/g, " ") : key.toUpperCase();

  if (isPending) {
    return (
      <div className="flex h-full flex-col justify-center gap-2 px-2">
        <div className="h-3 w-16 animate-pulse rounded-full bg-on-media-subtle" />
        <div className="h-5 w-24 animate-pulse rounded-full bg-on-media-subtle" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex h-full flex-col justify-center px-2 text-shadow-media">
        <span className="text-[0.7rem] uppercase tracking-[0.18em] text-on-media-muted">
          {label}
        </span>
        <span className="text-sm text-on-media-muted">Unavailable</span>
      </div>
    );
  }

  const up = data.changePercent >= 0;

  return (
    <div className="flex h-full flex-col justify-center px-2 text-shadow-media">
      <span className="truncate text-[0.68rem] font-medium uppercase tracking-[0.2em] text-on-media-muted">
        {isCrypto ? label : data.symbol}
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
      </span>
    </div>
  );
}
