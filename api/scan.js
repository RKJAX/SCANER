import ccxt from "ccxt";

const EXCHANGES = [
  { id: "binance", name: "Binance" }, { id: "bybit", name: "Bybit" },
  { id: "okx", name: "OKX" }, { id: "bitget", name: "Bitget" },
  { id: "gateio", name: "Gate.io" }, { id: "bingx", name: "BingX" },
  { id: "htx", name: "HTX" }, { id: "kucoin", name: "KuCoin" },
  { id: "mexc", name: "MEXC" }, { id: "hyperliquid", name: "Hyperliquid" },
  { id: "bitmart", name: "BitMart" }, { id: "xt", name: "XT.com" },
  { id: "ourbit", name: "Ourbit" }, { id: "kcex", name: "KCEX" },
  { id: "ju", name: "Ju.com" }, { id: "levex", name: "LeveX" },
  { id: "edgex", name: "edgeX" }, { id: "aster", name: "ASTER" },
  { id: "kraken", name: "Kraken" }, { id: "coinbase", name: "Coinbase" }
];
const instances = new Map();

function getExchange(id) {
  if (!ccxt.exchanges.includes(id)) throw new Error("Адаптер CCXT для этой биржи пока отсутствует.");
  if (!instances.has(id)) {
    const Ctor = ccxt[id];
    instances.set(id, new Ctor({ enableRateLimit: true, timeout: 12000 }));
  }
  return instances.get(id);
}
const num = (v) => v === null || v === undefined || v === "" ? null : (Number.isFinite(Number(v)) ? Number(v) : null);
function buyForQuote(asks, quoteAmount) {
  let remaining = quoteAmount, base = 0, quote = 0;
  for (const [price, qty] of asks || []) {
    const takeQuote = Math.min(remaining, price * qty);
    if (price <= 0 || qty <= 0) continue;
    const takeBase = takeQuote / price;
    base += takeBase; quote += takeQuote; remaining -= takeQuote;
    if (remaining <= 1e-8) break;
  }
  return remaining > Math.max(0.01, quoteAmount * 0.0001) || base === 0 ? null : { base, quote, vwap: quote / base };
}
function sellBase(bids, baseAmount) {
  let remaining = baseAmount, quote = 0, base = 0;
  for (const [price, qty] of bids || []) {
    const take = Math.min(remaining, qty);
    if (price <= 0 || qty <= 0) continue;
    quote += take * price; base += take; remaining -= take;
    if (remaining <= 1e-10) break;
  }
  return remaining > Math.max(1e-8, baseAmount * 0.0001) || base === 0 ? null : { base, quote, vwap: quote / base };
}
async function safeMarkets(exchange) {
  await exchange.loadMarkets();
  return exchange.markets;
}
function marketFor(markets, pair, type) {
  return Object.values(markets).find(m =>
    m.active !== false && m.base + "/" + m.quote === pair &&
    (type === "spot" ? m.spot === true : m.swap === true && m.linear === true && m.quote === "USDT" && m.settle === "USDT")
  );
}
function depthUsd(levels) {
  return (levels || []).reduce((sum, [price, qty]) => sum + price * qty, 0);
}
async function fetchLeg(exchange, market, side) {
  const book = await exchange.fetchOrderBook(market.symbol, 20);
  if (!book?.bids?.length || !book?.asks?.length) throw new Error("Пустой стакан.");
  return { book, side };
}
async function scanRoute(buyEx, sellEx, pair, amount) {
  const [buyMarkets, sellMarkets] = await Promise.all([safeMarkets(buyEx), safeMarkets(sellEx)]);
  const spot = marketFor(buyMarkets, pair, "spot");
  const perp = marketFor(sellMarkets, pair, "swap");
  if (!spot || !perp) return null;
  const [buy, sell] = await Promise.all([
    fetchLeg(buyEx, spot, "buy"),
    fetchLeg(sellEx, perp, "sell")
  ]);
  const purchase = buyForQuote(buy.book.asks, amount);
  if (!purchase) return null;
  const sale = sellBase(sell.book.bids, purchase.base);
  if (!sale) return null;
  const buyFee = num(spot.taker);
  const sellFee = num(perp.taker);
  if (buyFee === null || sellFee === null) return {
    pair, buyExchange: buyEx.id, sellExchange: sellEx.id,
    buyPrice: purchase.vwap, sellPrice: sale.vwap, amount,
    grossSpreadPct: (sale.vwap / purchase.vwap - 1) * 100,
    netSpreadPct: null, feesConfirmed: false, fundingRate: null,
    slippagePct: Math.max(0, (purchase.vwap / buy.book.asks[0][0] - 1) * 100, (sell.book.bids[0][0] - sale.vwap) / sell.book.bids[0][0] * 100),
    liquidityUsd: Math.min(depthUsd(buy.book.asks), depthUsd(sell.book.bids)),
    status: "Нет подтверждённых комиссий"
  };
  const funding = typeof sellEx.fetchFundingRate === "function"
    ? await sellEx.fetchFundingRate(perp.symbol).catch(() => null) : null;
  const fundingRate = num(funding?.fundingRate);
  const gross = (sale.vwap / purchase.vwap - 1) * 100;
  const feePct = (buyFee + sellFee) * 100;
  const bestAsk = buy.book.asks[0][0], bestBid = sell.book.bids[0][0];
  const buySlippagePct = (purchase.vwap / bestAsk - 1) * 100;
  const sellSlippagePct = (bestBid - sale.vwap) / bestBid * 100;
  const slippagePct = Math.max(0, buySlippagePct, sellSlippagePct);
  const liquidityUsd = Math.min(depthUsd(buy.book.asks), depthUsd(sell.book.bids));
  const fundingPct = fundingRate === null ? null : fundingRate * 100;
  const net = fundingPct === null ? null : gross - feePct + fundingPct;
  return {
    pair, buyExchange: buyEx.id, sellExchange: sellEx.id,
    buyPrice: purchase.vwap, sellPrice: sale.vwap, amount,
    baseAmount: purchase.base, grossSpreadPct: gross,
    buyFeePct: buyFee * 100, sellFeePct: sellFee * 100,
    fundingRatePct: fundingPct, netSpreadPct: net,
    slippagePct, liquidityUsd,
    feesConfirmed: true, fundingConfirmed: fundingRate !== null,
    updatedAt: new Date().toISOString(),
    buyUrl: buyEx.urls?.www || null, sellUrl: sellEx.urls?.www || null
  };
}
export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  const ids = String(req.query.exchanges || "").split(",").filter(Boolean);
  const pair = String(req.query.pair || "BTC/USDT").trim().toUpperCase();
  const amount = Number(req.query.amount || 1000);
  if (ids.length < 1 || ids.length > 4 || ids.some(id => !EXCHANGES.some(e => e.id === id))) {
    return res.status(400).json({ error: "Выберите от 1 до 4 бирж из списка." });
  }
  if (!/^[A-Z0-9]{2,20}\/USDT$/.test(pair) || !Number.isFinite(amount) || amount <= 0 || amount > 10000000) {
    return res.status(400).json({ error: "Проверьте торговую пару и сумму сделки в USDT." });
  }
  const results = [], errors = [];
  for (const buyId of ids) for (const sellId of ids) {
    if (buyId === sellId) continue;
    try {
      const buyEx = getExchange(buyId), sellEx = getExchange(sellId);
      const result = await scanRoute(buyEx, sellEx, pair, amount);
      if (result) results.push(result);
    } catch (error) {
      errors.push({ buyExchange: buyId, sellExchange: sellId, message: error.message || "Ошибка получения данных." });
    }
  }
  results.sort((a, b) => (b.netSpreadPct ?? -Infinity) - (a.netSpreadPct ?? -Infinity));
  const supported = EXCHANGES.map(e => ({
    ...e, adapterAvailable: ccxt.exchanges.includes(e.id)
  }));
  return res.status(200).json({
    source: "Публичные API бирж через CCXT",
    strategy: "Покупка Spot / продажа USDT-M Perpetual",
    pair, amount, updatedAt: new Date().toISOString(),
    exchanges: supported, results, errors,
    notice: "Чистый результат рассчитывается только при наличии ставок комиссий и Funding Rate. Публичные тарифы биржи могут отличаться от персонального уровня аккаунта."
  });
}