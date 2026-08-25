// Small offline catalog so crypto tickers can be resolved from either a
// CoinGecko id ("bitcoin"), a ticker symbol ("BTC") or a display name.
// Used by both the web build (server functions) and the static extension build.

export interface CoinEntry {
  id: string; // CoinGecko id — also what we persist in widget.config.coin
  symbol: string; // exchange symbol, e.g. BTC
  name: string; // display name
}

export const COINS: CoinEntry[] = [
  { id: "bitcoin", symbol: "BTC", name: "Bitcoin" },
  { id: "ethereum", symbol: "ETH", name: "Ethereum" },
  { id: "solana", symbol: "SOL", name: "Solana" },
  { id: "ripple", symbol: "XRP", name: "XRP" },
  { id: "binancecoin", symbol: "BNB", name: "BNB" },
  { id: "cardano", symbol: "ADA", name: "Cardano" },
  { id: "dogecoin", symbol: "DOGE", name: "Dogecoin" },
  { id: "tron", symbol: "TRX", name: "TRON" },
  { id: "avalanche-2", symbol: "AVAX", name: "Avalanche" },
  { id: "chainlink", symbol: "LINK", name: "Chainlink" },
  { id: "polkadot", symbol: "DOT", name: "Polkadot" },
  { id: "litecoin", symbol: "LTC", name: "Litecoin" },
  { id: "matic-network", symbol: "MATIC", name: "Polygon" },
  { id: "shiba-inu", symbol: "SHIB", name: "Shiba Inu" },
  { id: "uniswap", symbol: "UNI", name: "Uniswap" },
  { id: "bitcoin-cash", symbol: "BCH", name: "Bitcoin Cash" },
  { id: "stellar", symbol: "XLM", name: "Stellar" },
  { id: "cosmos", symbol: "ATOM", name: "Cosmos" },
  { id: "monero", symbol: "XMR", name: "Monero" },
  { id: "ethereum-classic", symbol: "ETC", name: "Ethereum Classic" },
  { id: "aptos", symbol: "APT", name: "Aptos" },
  { id: "arbitrum", symbol: "ARB", name: "Arbitrum" },
  { id: "optimism", symbol: "OP", name: "Optimism" },
  { id: "near", symbol: "NEAR", name: "NEAR Protocol" },
  { id: "internet-computer", symbol: "ICP", name: "Internet Computer" },
  { id: "filecoin", symbol: "FIL", name: "Filecoin" },
  { id: "hedera-hashgraph", symbol: "HBAR", name: "Hedera" },
  { id: "vechain", symbol: "VET", name: "VeChain" },
  { id: "algorand", symbol: "ALGO", name: "Algorand" },
  { id: "aave", symbol: "AAVE", name: "Aave" },
  { id: "the-sandbox", symbol: "SAND", name: "The Sandbox" },
  { id: "decentraland", symbol: "MANA", name: "Decentraland" },
  { id: "injective-protocol", symbol: "INJ", name: "Injective" },
  { id: "sui", symbol: "SUI", name: "Sui" },
  { id: "sei-network", symbol: "SEI", name: "Sei" },
  { id: "render-token", symbol: "RENDER", name: "Render" },
  { id: "pepe", symbol: "PEPE", name: "Pepe" },
  { id: "toncoin", symbol: "TON", name: "Toncoin" },
  { id: "tezos", symbol: "XTZ", name: "Tezos" },
  { id: "maker", symbol: "MKR", name: "Maker" },
  { id: "kaspa", symbol: "KAS", name: "Kaspa" },
  { id: "worldcoin-wld", symbol: "WLD", name: "Worldcoin" },
];

const bySymbol = new Map(COINS.map((c) => [c.symbol.toLowerCase(), c]));
const byId = new Map(COINS.map((c) => [c.id, c]));
const byName = new Map(COINS.map((c) => [c.name.toLowerCase(), c]));

/** Accepts a CoinGecko id, a symbol or a name and returns a usable entry. */
export function resolveCoin(raw: string): CoinEntry {
  const key = raw.trim().toLowerCase();
  const hit = byId.get(key) ?? bySymbol.get(key) ?? byName.get(key);
  if (hit) return hit;
  // Unknown coin: assume the input is either an id or a symbol.
  const looksLikeSymbol = /^[a-z0-9]{2,10}$/.test(key) && !key.includes("-");
  return {
    id: key,
    symbol: looksLikeSymbol ? key.toUpperCase() : key.replace(/[^a-z0-9]/g, "").toUpperCase(),
    name: key.replace(/-/g, " ").replace(/\b\w/g, (m) => m.toUpperCase()),
  };
}

export function searchCoins(query: string, limit = 6): CoinEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const scored = COINS.map((c) => {
    const sym = c.symbol.toLowerCase();
    const name = c.name.toLowerCase();
    let score = -1;
    if (sym === q || c.id === q) score = 100;
    else if (name === q) score = 95;
    else if (sym.startsWith(q)) score = 80;
    else if (name.startsWith(q)) score = 70;
    else if (c.id.startsWith(q)) score = 65;
    else if (name.includes(q) || c.id.includes(q)) score = 40;
    return { c, score };
  })
    .filter((s) => s.score >= 0)
    .sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.c);
}
