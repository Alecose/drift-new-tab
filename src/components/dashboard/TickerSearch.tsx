import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Loader2, Search } from "lucide-react";
import { searchTickers, type TickerSuggestion } from "@/lib/market.functions";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type TickerKind = "stock" | "crypto";

interface Props {
  kind: TickerKind;
  /** current stored value: stock symbol or coin id */
  value: string;
  onSelect: (suggestion: TickerSuggestion) => void;
  /** already-used keys, formatted `stock:AAPL` / `crypto:bitcoin` */
  takenKeys?: string[];
}

const keyOf = (s: TickerSuggestion) => `${s.kind}:${s.value.toLowerCase()}`;

export function TickerSearch({ kind, value, onSelect, takenKeys = [] }: Props) {
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const search = useServerFn(searchTickers);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 280);
    return () => clearTimeout(t);
  }, [query]);

  const { data, isFetching } = useQuery({
    queryKey: ["ticker-search", debounced],
    queryFn: () => search({ data: { query: debounced } }),
    enabled: debounced.length >= 1,
    staleTime: 60_000,
    retry: 1,
  });

  const taken = useMemo(() => new Set(takenKeys.map((k) => k.toLowerCase())), [takenKeys]);

  const results = useMemo(() => {
    const all = data ?? [];
    const preferred = all.filter((s) => s.kind === kind);
    const other = all.filter((s) => s.kind !== kind);
    return [...preferred, ...other].slice(0, 10);
  }, [data, kind]);

  useEffect(() => setActive(0), [debounced, results.length]);

  const choose = (s: TickerSuggestion) => {
    if (taken.has(keyOf(s)) && s.value.toLowerCase() !== value.toLowerCase()) return;
    onSelect(s);
    setQuery("");
    setDebounced("");
    setOpen(false);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || results.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i - 1 + results.length) % results.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const hit = results[active];
      if (hit) choose(hit);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  const groups: Array<{ label: string; items: TickerSuggestion[] }> = [
    { label: "Stocks", items: results.filter((r) => r.kind === "stock") },
    { label: "Crypto", items: results.filter((r) => r.kind === "crypto") },
  ].filter((g) => g.items.length > 0);

  return (
    <div className="relative">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-panel-foreground/40" />
        {isFetching && (
          <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-panel-foreground/40" />
        )}
        <Input
          className="pl-9"
          value={query}
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          placeholder={kind === "crypto" ? "Search Bitcoin, ETH, SOL…" : "Search Apple, NVDA…"}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={onKeyDown}
        />
      </div>

      {open && debounced.length >= 1 && (
        <div
          ref={listRef}
          role="listbox"
          className="absolute z-50 mt-1.5 max-h-64 w-full overflow-y-auto rounded-lg border border-border/40 bg-panel p-1 shadow-xl backdrop-blur-xl"
        >
          {results.length === 0 && (
            <p className="px-3 py-3 text-[0.8rem] text-panel-foreground/60">
              {isFetching ? "Searching…" : "No matches found"}
            </p>
          )}
          {groups.map((group) => (
            <div key={group.label}>
              <p className="px-2 pb-1 pt-2 text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-panel-foreground/45">
                {group.label}
              </p>
              {group.items.map((s) => {
                const idx = results.indexOf(s);
                const isTaken = taken.has(keyOf(s)) && s.value.toLowerCase() !== value.toLowerCase();
                const selected = s.value.toLowerCase() === value.toLowerCase();
                return (
                  <button
                    key={keyOf(s)}
                    type="button"
                    role="option"
                    aria-selected={idx === active}
                    disabled={isTaken}
                    onMouseEnter={() => setActive(idx)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => choose(s)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left transition-colors",
                      idx === active && !isTaken && "bg-panel-foreground/10",
                      isTaken && "cursor-not-allowed opacity-45",
                    )}
                  >
                    <span className="w-16 shrink-0 truncate text-[0.78rem] font-semibold tabular-nums">
                      {s.symbol}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[0.78rem] text-panel-foreground/70">
                      {s.name}
                      {s.exchange ? ` · ${s.exchange}` : ""}
                    </span>
                    {isTaken && (
                      <span className="shrink-0 text-[0.65rem] uppercase tracking-wide text-panel-foreground/50">
                        Added
                      </span>
                    )}
                    {selected && <Check className="size-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
