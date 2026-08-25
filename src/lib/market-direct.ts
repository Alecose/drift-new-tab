// Plain fetch implementations shared by the server functions (web build) and the
// Chrome extension build, where there is no server and the extension page calls
// the APIs directly (allowed by host_permissions in manifest.json).

import { resolveCoin, searchCoins } from "./coin-catalog";

export interface Quote {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  currency: string;
}

export interface FeedItem {
  title: string;
  link: string;
  date: string | null;
}

export interface TickerSuggestion {
  kind: "stock" | "crypto";
  /** value to store in widget config: stock symbol, or CoinGecko coin id */
  value: string;
  symbol: string;
  name: string;
  exchange?: string;
}

const YAHOO_HOSTS = ["https://query1.finance.yahoo.com", "https://query2.finance.yahoo.com"];

async function yahooJson<T>(path: string): Promise<T | null> {
  for (const host of YAHOO_HOSTS) {
    try {
      const res = await fetch(`${host}${path}`, {
        headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0" },
      });
      if (!res.ok) continue;
      return (await res.json()) as T;
    } catch {
      // try the next host
    }
  }
  return null;
}

interface YahooMeta {
  regularMarketPrice?: number;
  chartPreviousClose?: number;
  previousClose?: number;
  currency?: string;
  shortName?: string;
  longName?: string;
  symbol?: string;
}

async function yahooQuote(ticker: string): Promise<Quote | null> {
  const json = await yahooJson<{ chart?: { result?: Array<{ meta?: YahooMeta }> } }>(
    `/v8/finance/chart/${encodeURIComponent(ticker)}?range=2d&interval=1d`,
  );
  const meta = json?.chart?.result?.[0]?.meta;
  const price = meta?.regularMarketPrice;
  if (!meta || typeof price !== "number" || !Number.isFinite(price)) return null;
  const prev = meta.chartPreviousClose ?? meta.previousClose ?? price;
  return {
    symbol: meta.symbol ?? ticker,
    name: meta.shortName ?? meta.longName ?? ticker,
    price,
    change: price - prev,
    changePercent: prev ? ((price - prev) / prev) * 100 : 0,
    currency: meta.currency ?? "USD",
  };
}

export async function fetchStockQuote(rawSymbol: string): Promise<Quote> {
  const symbol = rawSymbol.trim().toUpperCase();
  const quote = await yahooQuote(symbol);
  if (!quote) throw new Error(`Quote unavailable for ${symbol}`);
  return quote;
}

export async function fetchCryptoQuote(rawCoin: string): Promise<Quote> {
  const coin = resolveCoin(rawCoin);
  const base = { symbol: coin.symbol, name: coin.name, currency: "USD" };

  // 1) Yahoo Finance — same host family that already serves stocks, so it is the
  //    most reliable source from the serverless runtime and from the extension.
  const yahoo = await yahooQuote(`${coin.symbol}-USD`);
  if (yahoo) return { ...yahoo, symbol: coin.symbol, name: coin.name };

  // 2) CoinGecko (public, rate-limited without a key).
  try {
    const res = await fetch(
      `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(coin.id)}&vs_currencies=usd&include_24hr_change=true`,
      { headers: { Accept: "application/json" } },
    );
    if (res.ok) {
      const json = (await res.json()) as Record<string, { usd?: number; usd_24h_change?: number }>;
      const entry = json[coin.id];
      if (entry?.usd) {
        const pct = entry.usd_24h_change ?? 0;
        return { ...base, price: entry.usd, change: (entry.usd * pct) / 100, changePercent: pct };
      }
    }
  } catch {
    // fall through
  }

  // 3) Coinbase spot price + previous day close (no key required).
  try {
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const [nowRes, prevRes] = await Promise.all([
      fetch(`https://api.coinbase.com/v2/prices/${coin.symbol}-USD/spot`),
      fetch(`https://api.coinbase.com/v2/prices/${coin.symbol}-USD/spot?date=${yesterday}`),
    ]);
    if (nowRes.ok) {
      const nowJson = (await nowRes.json()) as { data?: { amount?: string } };
      const price = Number(nowJson.data?.amount);
      if (Number.isFinite(price) && price > 0) {
        let prev = price;
        if (prevRes.ok) {
          const prevJson = (await prevRes.json()) as { data?: { amount?: string } };
          const p = Number(prevJson.data?.amount);
          if (Number.isFinite(p) && p > 0) prev = p;
        }
        return {
          ...base,
          price,
          change: price - prev,
          changePercent: prev ? ((price - prev) / prev) * 100 : 0,
        };
      }
    }
  } catch {
    // fall through
  }

  // 4) Binance 24h ticker (blocked in some regions, so it is last).
  try {
    const res = await fetch(
      `https://api.binance.com/api/v3/ticker/24hr?symbol=${coin.symbol}USDT`,
      { headers: { Accept: "application/json" } },
    );
    if (res.ok) {
      const j = (await res.json()) as { lastPrice?: string; priceChangePercent?: string };
      const price = Number(j.lastPrice);
      if (Number.isFinite(price) && price > 0) {
        const pct = Number(j.priceChangePercent) || 0;
        return { ...base, price, change: (price * pct) / 100, changePercent: pct };
      }
    }
  } catch {
    // fall through
  }

  throw new Error(`Price unavailable for ${coin.name}`);
}

interface YahooSearchQuote {
  symbol?: string;
  shortname?: string;
  longname?: string;
  quoteType?: string;
  exchDisp?: string;
}

/** Autocomplete across stocks/ETFs (Yahoo) and crypto (Yahoo + local catalog). */
export async function searchTickers(rawQuery: string): Promise<TickerSuggestion[]> {
  const query = rawQuery.trim();
  if (!query) return [];

  const stocks: TickerSuggestion[] = [];
  const crypto: TickerSuggestion[] = [];

  const json = await yahooJson<{ quotes?: YahooSearchQuote[] }>(
    `/v1/finance/search?q=${encodeURIComponent(query)}&quotesCount=12&newsCount=0&listsCount=0`,
  );

  for (const q of json?.quotes ?? []) {
    const symbol = q.symbol?.trim();
    if (!symbol) continue;
    const name = q.shortname ?? q.longname ?? symbol;
    const type = q.quoteType ?? "";
    if (type === "CRYPTOCURRENCY") {
      if (!symbol.endsWith("-USD")) continue;
      const bare = symbol.slice(0, -4);
      const entry = resolveCoin(bare);
      if (crypto.some((c) => c.symbol === entry.symbol)) continue;
      crypto.push({
        kind: "crypto",
        value: entry.id,
        symbol: entry.symbol,
        name: name.replace(/\s+USD$/i, ""),
      });
    } else if (type === "EQUITY" || type === "ETF" || type === "INDEX" || type === "MUTUALFUND") {
      if (stocks.some((s) => s.symbol === symbol)) continue;
      const item: TickerSuggestion = { kind: "stock", value: symbol, symbol, name };
      if (q.exchDisp) item.exchange = q.exchDisp;
      stocks.push(item);
    }
  }

  for (const c of searchCoins(query)) {
    if (crypto.some((x) => x.value === c.id)) continue;
    crypto.push({ kind: "crypto", value: c.id, symbol: c.symbol, name: c.name });
  }

  return [...stocks.slice(0, 8), ...crypto.slice(0, 8)];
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

export async function fetchFeed(url: string): Promise<{ title: string; items: FeedItem[] }> {
  const res = await fetch(url, {
    headers: { Accept: "application/rss+xml, application/xml, */*" },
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
}

export async function fetchEmbeddable(
  url: string,
): Promise<{ embeddable: boolean; title: string | null }> {
  try {
    const res = await fetch(url);
    const xfo = (res.headers.get("x-frame-options") ?? "").toLowerCase();
    const csp = (res.headers.get("content-security-policy") ?? "").toLowerCase();
    const blockedByCsp =
      /frame-ancestors\s+([^;]*)/.exec(csp)?.[1]?.includes("none") ??
      /frame-ancestors\s+'self'/.test(csp);
    const embeddable = !(xfo.includes("deny") || xfo.includes("sameorigin") || blockedByCsp);
    const html = res.headers.get("content-type")?.includes("text/html") ? await res.text() : "";
    const title = html ? decode(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "") : null;
    return { embeddable, title: title || null };
  } catch {
    return { embeddable: false, title: null };
  }
}
