// Extension build replaces "@/lib/market.functions" with this module (see
// vite.extension.config.ts). Same call signature as server functions, but the
// requests are made straight from the extension page.
import {
  fetchCryptoQuote,
  fetchEmbeddable,
  fetchFeed,
  fetchStockQuote,
  type FeedItem,
  type Quote,
} from "./market-direct";

export type { FeedItem, Quote };

export const getStockQuote = ({ data }: { data: { symbol: string } }) =>
  fetchStockQuote(data.symbol);

export const getCryptoQuote = ({ data }: { data: { coin: string } }) => fetchCryptoQuote(data.coin);

export const getFeed = ({ data }: { data: { url: string } }) => fetchFeed(data.url);

export const checkEmbeddable = ({ data }: { data: { url: string } }) => fetchEmbeddable(data.url);
