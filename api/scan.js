const EXCHANGES = [
  { id: "binance", name: "Binance", slugs: ["binance"] },
  { id: "bybit", name: "Bybit", slugs: ["bybit"] },
  { id: "okx", name: "OKX", slugs: ["okx"] },
  { id: "bitget", name: "Bitget", slugs: ["bitget"] },
  { id: "gateio", name: "Gate.io", slugs: ["gate-io", "gateio"] },
  { id: "bingx", name: "BingX", slugs: ["bingx"] },
  { id: "htx", name: "HTX", slugs: ["htx"] },
  { id: "kucoin", name: "KuCoin", slugs: ["kucoin"] },
  { id: "mexc", name: "MEXC", slugs: ["mexc"] },
  { id: "hyperliquid", name: "Hyperliquid", slugs: ["hyperliquid"] },
  { id: "bitmart", name: "BitMart", slugs: ["bitmart"] },
  { id: "xt", name: "XT.com", slugs: ["xt-com", "xt"] },
  { id: "ourbit", name: "Ourbit", slugs: ["ourbit"] },
  { id: "kcex", name: "KCEX", slugs: ["kcex"] },
  { id: "ju", name: "Ju.com", slugs: ["ju-com", "ju"] },
  { id: "levex", name: "LeveX", slugs: ["levex"] },
  { id: "edgex", name: "edgeX", slugs: ["edgex"] },
  { id: "aster", name: "ASTER", slugs: ["aster"] },
  { id: "kraken", name: "Kraken", slugs: ["kraken"] },
  { id: "coinbase", name: "Coinbase", slugs: ["coinbase-exchange", "coinbase"] }
];
const API = "https://pro-api.coinmarketcap.com";
const key = () => process.env.CMC_API_KEY;

async function cmc(path, params) {
  if (!key()) throw new Error("CMC_API_KEY не настроен. Для реальных рыночных пар нужен ключ CoinMarketCap API.");
  const url = new URL(path, API);
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  const response = await fetch(url, {
    headers: { "X-CMC_PRO_API_KEY": key(), Accept: "application/json" },
    signal: AbortSignal.timeout(15000)
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body.status?.error_code) {
    const message = body.status?.error_message || `CoinMarketCap API HTTP ${response.status}`;
    if (response.status === 403) throw new Error("CoinMarketCap отклонил запрос. Endpoint Spot Market Pairs доступен на тарифах Growth и выше.");
    if (response.status === 429) throw new Error("Превышен лимит запросов CoinMarketCap.");
    throw new Error(message);
  }
  return body.data;
}
function exchangeConfig(id) { return EXCHANGES.find(x => x.id === id); }
function matchesExchange(record, selectedId, derivative = false) {
  const config = exchangeConfig(selectedId);
  const slug = derivative ? record.exchange?.exchange_slug : record.exchange?.slug;
  return Boolean(config && config.slugs.includes(String(slug || "").toLowerCase()));
}
function marketSymbol(record, derivative = false) {
  const value = derivative ? record.market_pair_symbol : record.market_pair;
  return String(value || "").toUpperCase().replace(/\\s/g, "");
}
function quoteSymbol(record) {
  return String(record.market_pair_quote?.symbol || record.market_pair_quote?.currency_symbol || "").toUpperCase();
}
function cleanSpot(record) {
  const q = record.quote?.USD || record.quote?.exchange_reported || {};
  return {
    exchangeName: record.exchange?.name || "—",
    exchangeSlug: record.exchange?.slug || "",
    pair: marketSymbol(record),
    price: Number(q.price),
    volume24hUsd: Number(q.volume_24h ?? q.volume_24h_quote),
    updatedAt: q.last_updated || null,
    marketUrl: record.market_url || null,
    outlier: Boolean(record.outlier_detected)
  };
}
function cleanPerp(record) {
  const q = (record.quotes || []).find(x => x.convert_symbol === "USD") || record.quotes?.[0] || {};
  const reported = (record.exchange_reported_quotes || []).find(x => x.convert_symbol === "USD") || record.exchange_reported_quotes?.[0] || {};
  return {
    exchangeName: record.exchange?.exchange_name || "—",
    exchangeSlug: record.exchange?.exchange_slug || "",
    pair: marketSymbol(record, true),
    price: Number(q.price ?? reported.price),
    volume24hUsd: Number(q.volume_24h ?? reported.volume_24h_quote),
    fundingRate: Number.isFinite(Number(reported.funding_rate)) ? Number(reported.funding_rate) : null,
    openInterest: Number(q.open_interest ?? reported.open_interest),
    updatedAt: reported.last_updated || q.last_updated || null
  };
}
function validNumber(n) { return Number.isFinite(n) && n > 0; }

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  const ids = String(req.query.exchanges || "").split(",").filter(Boolean);
  const pair = String(req.query.pair || "BTC/USDT").trim().toUpperCase();
  const amount = Number(req.query.amount || 1000);
  if (ids.length < 1 || ids.length > 4 || ids.some(id => !exchangeConfig(id))) {
    return res.status(400).json({ error: "Выберите от 1 до 4 бирж из списка." });
  }
  if (!/^[A-Z0-9]{2,20}\\/USDT$/.test(pair) || !Number.isFinite(amount) || amount <= 0 || amount > 10000000) {
    return res.status(400).json({ error: "Проверьте торговую пару и сумму сделки в USDT." });
  }
  const symbol = pair.split("/")[0];
  try {
    const [spotData, perpData] = await Promise.all([
      cmc("/v2/cryptocurrency/market-pairs/latest", {
        symbol, category: "spot", matched_symbol: "USDT", convert: "USD",
        limit: 5000, aux: "market_url"
      }),
      cmc("/v5/cryptocurrency/derivatives/market-pairs/list/latest", {
        crypto_symbol: symbol, category: "perpetual", matched_symbol: "USDT",
        convert: "USD", limit: 5000
      })
    ]);
    const spots = (spotData.market_pairs || [])
      .filter(p => quoteSymbol(p) === "USDT" && marketSymbol(p) === pair && !p.outlier_detected && !p.exclusions)
      .map(cleanSpot).filter(p => validNumber(p.price));
    const perps = (perpData.market_pairs || [])
      .filter(p => quoteSymbol(p) === "USDT" && marketSymbol(p, true) === pair && !p.outlier_detected && !p.exclusions)
      .map(cleanPerp).filter(p => validNumber(p.price));
    const results = [];
    for (const buyId of ids) for (const sellId of ids) {
      if (buyId === sellId) continue;
      const buyExchange = spots.filter(p => matchesExchange({ exchange: { slug: p.exchangeSlug } }, buyId));
      const sellExchange = perps.filter(p => matchesExchange({ exchange: { exchange_slug: p.exchangeSlug } }, sellId, true));
      for (const spot of buyExchange) for (const perp of sellExchange) {
        const grossSpreadPct = (perp.price / spot.price - 1) * 100;
        results.push({
          pair, buyExchange: buyId, sellExchange: sellId,
          buyExchangeName: spot.exchangeName, sellExchangeName: perp.exchangeName,
          buyPrice: spot.price, sellPrice: perp.price,
          amount, grossSpreadPct, netSpreadPct: null,
          buyVolume24hUsd: validNumber(spot.volume24hUsd) ? spot.volume24hUsd : null,
          sellVolume24hUsd: validNumber(perp.volume24hUsd) ? perp.volume24hUsd : null,
          fundingRatePct: perp.fundingRate === null ? null : perp.fundingRate * 100,
          openInterestUsd: validNumber(perp.openInterest) ? perp.openInterest : null,
          feesConfirmed: false, fundingConfirmed: perp.fundingRate !== null,
          slippagePct: null, liquidityUsd: null,
          buyUpdatedAt: spot.updatedAt, sellUpdatedAt: perp.updatedAt,
          buyUrl: spot.marketUrl, sellUrl: null
        });
      }
    }
    results.sort((a,b) => b.grossSpreadPct - a.grossSpreadPct);
    return res.status(200).json({
      source: "CoinMarketCap",
      sourceUpdatedAt: new Date().toISOString(),
      strategy: "Spot price vs USDT perpetual reference price",
      pair, amount, exchanges: EXCHANGES.map(({id,name})=>({id,name})),
      results,
      notice: "Это сравнение последних рыночных цен CoinMarketCap, а не исполнимый стаканный сигнал. CMC не предоставляет здесь bid/ask, глубину стакана, пользовательские комиссии или проскальзывание. Чистая прибыль не рассчитывается."
    });
  } catch (error) {
    return res.status(502).json({ error: error.message || "Не удалось получить рыночные данные CoinMarketCap." });
  }
}