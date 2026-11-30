export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  const key = process.env.CMC_API_KEY;
  if (!key) return res.status(503).json({ error: "CMC_API_KEY не настроен. Добавьте ключ CoinMarketCap в переменные окружения." });
  try {
    const response = await fetch("https://pro-api.coinmarketcap.com/v1/global-metrics/quotes/latest", {
      headers: { "X-CMC_PRO_API_KEY": key, Accept: "application/json" },
      signal: AbortSignal.timeout(10000)
    });
    const payload = await response.json();
    if (!response.ok || payload.status?.error_code) {
      return res.status(response.status || 502).json({ error: payload.status?.error_message || "CoinMarketCap API вернул ошибку." });
    }
    const q = payload.data?.quote?.USD;
    return res.status(200).json({
      source: "CoinMarketCap",
      updatedAt: payload.data?.last_updated || null,
      marketCapUsd: q?.total_market_cap ?? null,
      volume24hUsd: q?.total_volume_24h ?? null,
      btcDominance: payload.data?.btc_dominance ?? null,
      ethDominance: payload.data?.eth_dominance ?? null
    });
  } catch (error) {
    return res.status(502).json({ error: error.name === "TimeoutError" ? "Тайм-аут CoinMarketCap." : "Не удалось получить данные CoinMarketCap." });
  }
}