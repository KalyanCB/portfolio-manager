const express = require("express");

const supabase = require("../services/supabaseClient");
const { getPortfolioWithAlerts } = require("../services/portfolioService");

const router = express.Router();

function parseOptionalNumber(value) {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : Number.NaN;
}

router.post("/portfolio", async (req, res) => {
  const {
    symbol,
    quantity,
    buy_price,
    stop_loss,
    target_price,
    time_horizon,
    notes,
  } = req.body ?? {};

  const cleanSymbol = String(symbol ?? "").trim();
  if (!cleanSymbol) {
    return res.status(400).json({ error: "symbol is required" });
  }

  const qty = Number(quantity);
  if (!Number.isFinite(qty) || qty <= 0) {
    return res.status(400).json({ error: "quantity must be a positive number" });
  }

  const buy = Number(buy_price);
  if (!Number.isFinite(buy) || buy < 0) {
    return res.status(400).json({ error: "buy_price must be a non-negative number" });
  }

  const stopLoss = parseOptionalNumber(stop_loss);
  if (Number.isNaN(stopLoss)) {
    return res.status(400).json({ error: "stop_loss must be a number when provided" });
  }

  const targetPrice = parseOptionalNumber(target_price);
  if (Number.isNaN(targetPrice)) {
    return res.status(400).json({ error: "target_price must be a number when provided" });
  }

  try {
    const payload = {
      symbol: cleanSymbol,
      quantity: qty,
      buy_price: buy,
      stop_loss: stopLoss,
      target_price: targetPrice,
      time_horizon: time_horizon ? String(time_horizon).trim() : null,
      notes: notes ? String(notes).trim() : null,
      status: "ACTIVE",
    };

    const { data, error } = await supabase
      .from("portfolio")
      .insert(payload)
      .select("*")
      .single();

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    return res.status(201).json(data);
  } catch (err) {
    return res.status(500).json({ error: err.message || "Failed to create portfolio row" });
  }
});

router.get("/portfolio", async (_req, res) => {
  try {
    const enriched = await getPortfolioWithAlerts();
    return res.json(enriched);
  } catch (err) {
    return res.status(500).json({ error: err.message || "Failed to fetch portfolio" });
  }
});

router.delete("/portfolio/:id", async (req, res) => {
  const { id } = req.params;
  if (!id) {
    return res.status(400).json({ error: "id is required" });
  }

  try {
    const { data, error } = await supabase
      .from("portfolio")
      .delete()
      .eq("id", id)
      .select("id")
      .single();

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    if (!data) {
      return res.status(404).json({ error: "Portfolio row not found" });
    }

    return res.json({ deleted: true, id: data.id });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Failed to delete portfolio row" });
  }
});

module.exports = router;
