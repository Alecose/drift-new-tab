// Extension build replaces "@/lib/market.functions" with this module (see
// vite.extension.config.ts). Same call signature as server functions, but the
// requests are made straight from the extension page.
import {
  fetchCryptoQuote,
  fetchEmbeddable,
  fetchFeed,
  fetchStockQuote,
  searchTickers as searchTickersDirect,
  type FeedItem,
  type Quote,
  type TickerSuggestion,
} from "./market-direct";

export type { FeedItem, Quote, TickerSuggestion };

export const getStockQuote = ({ data }: { data: { symbol: string } }) =>
  fetchStockQuote(data.symbol);

export const getCryptoQuote = ({ data }: { data: { coin: string } }) => fetchCryptoQuote(data.coin);

export const searchTickers = ({ data }: { data: { query: string } }) =>
  searchTickersDirect(data.query);

export const getFeed = ({ data }: { data: { url: string } }) => fetchFeed(data.url);

export const checkEmbeddable = ({ data }: { data: { url: string } }) => fetchEmbeddable(data.url);
