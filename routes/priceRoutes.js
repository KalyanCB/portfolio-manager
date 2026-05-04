const express = require("express");
const axios = require("axios");

const { fetchYahooRegularMarketPrice } = require("../services/priceService");

const router = express.Router();

router.get("/price", async (req, res) => {
  const raw = req.query.symbol;
  const symbol = raw === undefined || raw === null ? "" : String(raw).trim();

  if (!symbol) {
    return res
      .status(400)
      .json({ error: "Query parameter symbol is required (e.g. ?symbol=RVNL.NS)" });
  }

  try {
    const price = await fetchYahooRegularMarketPrice(symbol);
    return res.json({ symbol, price });
  } catch (err) {
    if (err.yahooNotFound) {
      return res.status(404).json({ error: err.message });
    }
    if (axios.isAxiosError(err)) {
      return res.status(502).json({ error: "Failed to reach Yahoo Finance" });
    }
    return res.status(502).json({ error: err.message || "Failed to fetch price" });
  }
});

module.exports = router;
