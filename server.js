require("dotenv").config();

const { createApp } = require("./app");
const { startAlertScheduler } = require("./services/alertScheduler");

const app = createApp();

const PORT = Number.parseInt(process.env.PORT ?? "3001", 10) || 3001;

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});

startAlertScheduler();
