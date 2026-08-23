import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import {
  fetchCryptoQuote,
  fetchEmbeddable,
  fetchFeed,
  fetchStockQuote,
  type FeedItem,
  type Quote,
} from "./market-direct";

export type { FeedItem, Quote };

export const getStockQuote = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) => z.object({ symbol: z.string().min(1).max(16) }).parse(data))
  .handler(({ data }): Promise<Quote> => fetchStockQuote(data.symbol));

export const getCryptoQuote = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) => z.object({ coin: z.string().min(1).max(40) }).parse(data))
  .handler(({ data }): Promise<Quote> => fetchCryptoQuote(data.coin));

export const getFeed = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) => z.object({ url: z.string().url() }).parse(data))
  .handler(({ data }): Promise<{ title: string; items: FeedItem[] }> => fetchFeed(data.url));

export const checkEmbeddable = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) => z.object({ url: z.string().url() }).parse(data))
  .handler(
    ({ data }): Promise<{ embeddable: boolean; title: string | null }> => fetchEmbeddable(data.url),
  );
