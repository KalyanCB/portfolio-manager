const express = require("express");

const supabase = require("../services/supabaseClient");

const router = express.Router();

router.get("/alerts", async (_req, res) => {
  try {
    const { data, error } = await supabase
      .from("alerts")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(20);

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    return res.json(data ?? []);
  } catch (err) {
    return res.status(500).json({ error: err.message || "Failed to fetch alerts" });
  }
});

module.exports = router;
