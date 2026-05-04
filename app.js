const express = require("express");
const aiRoutes = require("./routes/aiRoutes");
const alertsRoutes = require("./routes/alertsRoutes");
const portfolioRoutes = require("./routes/portfolioRoutes");
const priceRoutes = require("./routes/priceRoutes");
const testRoutes = require("./routes/testRoutes");

function createApp() {
  const app = express();

  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use(portfolioRoutes);
  app.use(alertsRoutes);
  app.use(priceRoutes);
  app.use(aiRoutes);
  app.use(testRoutes);

  return app;
}

module.exports = { createApp };
