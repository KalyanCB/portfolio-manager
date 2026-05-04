const { fetchYahooRegularMarketPrice } = require("./priceService");
const { processAndStoreAlerts } = require("./alertEngine");
const { analyzeStock } = require("./aiService");
const supabase = require("./supabaseClient");

function round2(value) {
  return Math.round(value * 100) / 100;
}

async function getRawPortfolioRows() {
  const { data, error } = await supabase
    .from("portfolio")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return data ?? [];
}

async function buildEnrichedPortfolio(rows) {
  const priceBySymbol = new Map();

  function getPrice(symbol) {
    if (!priceBySymbol.has(symbol)) {
      priceBySymbol.set(symbol, fetchYahooRegularMarketPrice(symbol));
    }
    return priceBySymbol.get(symbol);
  }

  return Promise.all(
    rows.map(async (row) => {
      try {
        const currentPrice = Number(await getPrice(row.symbol));
        const quantity = Number(row.quantity);
        const buyPrice = Number(row.buy_price);
        const investedValue = round2(quantity * buyPrice);
        const currentValue = round2(quantity * currentPrice);
        const profitLoss = round2(currentValue - investedValue);
        const percentageChange =
          buyPrice > 0 ? round2(((currentPrice - buyPrice) / buyPrice) * 100) : null;

        return {
          ...row,
          current_price: round2(currentPrice),
          invested_value: investedValue,
          current_value: currentValue,
          profit_loss: profitLoss,
          percentage_change: percentageChange,
        };
      } catch (err) {
        return {
          ...row,
          current_price: null,
          invested_value: null,
          current_value: null,
          profit_loss: null,
          percentage_change: null,
          price_error:
            err.yahooNotFound === true ? err.message : err.message || "Failed to fetch price",
        };
      }
    }),
  );
}

async function getPortfolioWithAlerts() {
  const rows = await getRawPortfolioRows();
  const enriched = await buildEnrichedPortfolio(rows);
  const validForAlerts = enriched.filter((stock) => stock.current_price !== null);
  await processAndStoreAlerts(validForAlerts);
  return enriched;
}

async function runAlertEngine() {
  const rows = await getRawPortfolioRows();
  const enriched = await buildEnrichedPortfolio(rows);
  const validForAlerts = enriched.filter((stock) => stock.current_price !== null);
  return processAndStoreAlerts(validForAlerts);
}

async function getAiPortfolioAnalysis() {
  const rows = await getRawPortfolioRows();
  const enriched = await buildEnrichedPortfolio(rows);

  return Promise.all(
    enriched.map(async (stock) => {
      if (stock.current_price === null) {
        return {
          ...stock,
          ai: {
            action: "HOLD",
            confidence: "LOW",
            reason: "Price unavailable, fallback decision applied.",
            risk_level: "HIGH",
          },
        };
      }

      const ai = await analyzeStock(stock);
      return { ...stock, ai };
    }),
  );
}

module.exports = {
  getPortfolioWithAlerts,
  getAiPortfolioAnalysis,
  runAlertEngine,
};
