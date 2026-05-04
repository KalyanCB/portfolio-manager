const axios = require("axios");

const YAHOO_CHART_URL = "https://query1.finance.yahoo.com/v8/finance/chart";

async function fetchYahooRegularMarketPrice(symbol) {
  const url = `${YAHOO_CHART_URL}/${encodeURIComponent(symbol)}`;
  const { data } = await axios.get(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (compatible; PortfolioManager/1.0; +https://example.com)",
    },
    timeout: 15_000,
  });

  const yahooErr = data.chart?.error;
  if (yahooErr) {
    const err = new Error(yahooErr.description || yahooErr.code || "Unknown symbol");
    err.yahooNotFound = true;
    throw err;
  }

  const price = data.chart?.result?.[0]?.meta?.regularMarketPrice;
  if (typeof price !== "number" || Number.isNaN(price)) {
    throw new Error("Price unavailable");
  }

  return price;
}

module.exports = {
  fetchYahooRegularMarketPrice,
};
