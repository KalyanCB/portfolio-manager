const express = require("express");

const { getAiPortfolioAnalysis } = require("../services/portfolioService");

const router = express.Router();

router.get("/ai/portfolio-analysis", async (_req, res) => {
  try {
    const analysis = await getAiPortfolioAnalysis();
    return res.json(analysis);
  } catch (err) {
    return res.status(500).json({ error: err.message || "Failed to analyze portfolio" });
  }
});

module.exports = router;
