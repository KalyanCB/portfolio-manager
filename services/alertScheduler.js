const cron = require("node-cron");

const { runAlertEngine } = require("./portfolioService");

function startAlertScheduler() {
  cron.schedule("* * * * *", async () => {
    try {
      await runAlertEngine();
    } catch (err) {
      console.error("Scheduled alert engine failed:", err.message);
    }
  });

  console.log("Alert scheduler started (every 1 minute)");
}

module.exports = {
  startAlertScheduler,
};
