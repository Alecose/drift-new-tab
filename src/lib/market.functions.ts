import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export interface Quote {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  currency: string;
}

export const getStockQuote = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) => z.object({ symbol: z.string().min(1).max(16) }).parse(data))
  .handler(async ({ data }): Promise<Quote> => {
    const symbol = data.symbol.trim().toUpperCase();
    const res = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1d&interval=1d`,
      { headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" } },
    );
    if (!res.ok) throw new Error(`Quote unavailable for ${symbol}`);
    const json = (await res.json()) as {
      chart?: { result?: Array<{ meta?: Record<string, unknown> }> };
    };
    const meta = json.chart?.result?.[0]?.meta as
      | {
          regularMarketPrice?: number;
          chartPreviousClose?: number;
          previousClose?: number;
          currency?: string;
          shortName?: string;
          symbol?: string;
        }
      | undefined;
    if (!meta?.regularMarketPrice) throw new Error(`Quote unavailable for ${symbol}`);
    const price = meta.regularMarketPrice;
    const prev = meta.chartPreviousClose ?? meta.previousClose ?? price;
    return {
      symbol: meta.symbol ?? symbol,
      name: meta.shortName ?? symbol,
      price,
      change: price - prev,
      changePercent: prev ? ((price - prev) / prev) * 100 : 0,
      currency: meta.currency ?? "USD",
    };
  });

const COIN_SYMBOLS: Record<string, string> = {
  bitcoin: "BTC",
  ethereum: "ETH",
  solana: "SOL",
  cardano: "ADA",
  dogecoin: "DOGE",
  ripple: "XRP",
  litecoin: "LTC",
  polkadot: "DOT",
  chainlink: "LINK",
  avalanche: "AVAX",
  "avalanche-2": "AVAX",
  "matic-network": "MATIC",
  binancecoin: "BNB",
};

export const getCryptoQuote = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) => z.object({ coin: z.string().min(1).max(40) }).parse(data))
  .handler(async ({ data }): Promise<Quote> => {
    const coin = data.coin.trim().toLowerCase();
    const name = coin.replace(/-/g, " ");

    // 1) CoinGecko (rate-limited without a key, so failures are expected)
    try {
      const res = await fetch(
        `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(coin)}&vs_currencies=usd&include_24hr_change=true`,
        { headers: { Accept: "application/json" } },
      );
      if (res.ok) {
        const json = (await res.json()) as Record<string, { usd?: number; usd_24h_change?: number }>;
        const entry = json[coin];
        if (entry?.usd) {
          const pct = entry.usd_24h_change ?? 0;
          return {
            symbol: COIN_SYMBOLS[coin] ?? coin.toUpperCase(),
            name,
            price: entry.usd,
            change: (entry.usd * pct) / 100,
            changePercent: pct,
            currency: "USD",
          };
        }
      }
    } catch {
      // fall through to backup source
    }

    // 2) Fallback: Binance 24h ticker by symbol
    const ticker = COIN_SYMBOLS[coin] ?? coin.toUpperCase();
    try {
      const res = await fetch(`https://api.binance.com/api/v3/ticker/24hr?symbol=${ticker}USDT`, {
        headers: { Accept: "application/json" },
      });
      if (res.ok) {
        const j = (await res.json()) as { lastPrice?: string; priceChangePercent?: string };
        const price = Number(j.lastPrice);
        if (Number.isFinite(price) && price > 0) {
          const pct = Number(j.priceChangePercent) || 0;
          return {
            symbol: ticker,
            name,
            price,
            change: (price * pct) / 100,
            changePercent: pct,
            currency: "USD",
          };
        }
      }
    } catch {
      // fall through
    }

    throw new Error(`Price unavailable for ${coin}`);
  });


export interface FeedItem {
  title: string;
  link: string;
  date: string | null;
}

const decode = (s: string) =>
  s
    .replace(/<!\[CDATA\[(.*?)\]\]>/gs, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .trim();

export const getFeed = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) => z.object({ url: z.string().url() }).parse(data))
  .handler(async ({ data }): Promise<{ title: string; items: FeedItem[] }> => {
    const res = await fetch(data.url, {
      headers: { "User-Agent": "Mozilla/5.0", Accept: "application/rss+xml, application/xml, */*" },
    });
    if (!res.ok) throw new Error("Feed could not be loaded");
    const xml = await res.text();
    const feedTitle = decode(xml.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "Feed");
    const blocks = xml.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) ?? [];
    const items: FeedItem[] = blocks.slice(0, 12).map((block) => {
      const title = decode(block.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "Untitled");
      const link =
        block.match(/<link[^>]*href=["']([^"']+)["']/i)?.[1] ??
        decode(block.match(/<link[^>]*>([\s\S]*?)<\/link>/i)?.[1] ?? "");
      const date =
        block.match(/<(pubDate|updated|published)[^>]*>([\s\S]*?)<\/\1>/i)?.[2]?.trim() ?? null;
      return { title, link, date };
    });
    return { title: feedTitle, items };
  });

export const checkEmbeddable = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) => z.object({ url: z.string().url() }).parse(data))
  .handler(async ({ data }): Promise<{ embeddable: boolean; title: string | null }> => {
    try {
      const res = await fetch(data.url, {
        headers: { "User-Agent": "Mozilla/5.0" },
      });
      const xfo = (res.headers.get("x-frame-options") ?? "").toLowerCase();
      const csp = (res.headers.get("content-security-policy") ?? "").toLowerCase();
      const blockedByCsp =
        /frame-ancestors\s+([^;]*)/.exec(csp)?.[1]?.includes("none") ??
        /frame-ancestors\s+'self'/.test(csp);
      const embeddable = !(xfo.includes("deny") || xfo.includes("sameorigin") || blockedByCsp);
      const html = res.headers.get("content-type")?.includes("text/html")
        ? await res.text()
        : "";
      const title = html ? decode(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "") : null;
      return { embeddable, title: title || null };
    } catch {
      return { embeddable: false, title: null };
    }
  });
