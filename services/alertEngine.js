const supabase = require("./supabaseClient");
const { analyzeStock } = require("./aiService");
const { sendWhatsAppMessage } = require("./whatsappService");

const WHATSAPP_ELIGIBLE_TYPES = new Set(["STOP_LOSS", "TARGET", "MOMENTUM"]);
const CRITICAL_WHATSAPP_TYPES = new Set(["STOP_LOSS", "TARGET"]);
const AI_THROTTLE_WINDOW_MS = 15 * 60 * 1000;

function round2(value) {
  return Math.round(Number(value) * 100) / 100;
}

function buildAlertCandidates(stock) {
  const alerts = [];
  const current = Number(stock.current_price);
  const stop = Number(stock.stop_loss);
  const target = Number(stock.target_price);
  const change = Math.abs(Number(stock.percentage_change));

  if (Number.isFinite(stop) && current <= stop) {
    alerts.push({
      symbol: stock.symbol,
      type: "STOP_LOSS",
      message: `${stock.symbol} hit stop loss at ${current}`,
    });
  }

  if (Number.isFinite(target) && current >= target) {
    alerts.push({
      symbol: stock.symbol,
      type: "TARGET",
      message: `${stock.symbol} reached target at ${current}`,
    });
  }

  if (Number.isFinite(change) && change > 3) {
    alerts.push({
      symbol: stock.symbol,
      type: "MOMENTUM",
      message: `${stock.symbol} moved ${stock.percentage_change}% from entry`,
    });
  }

  return alerts;
}

async function attachAiToAlert(stock, alert) {
  const ai = await analyzeStock(stock);
  return {
    ...alert,
    ai_action: ai.action,
    ai_reason: ai.reason,
    confidence: ai.confidence,
    risk_level: ai.risk_level,
  };
}

async function getLatestAlertTimestamp(symbol) {
  const { data, error } = await supabase
    .from("alerts")
    .select("created_at")
    .eq("symbol", symbol)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error(`Failed to load latest alert for ${symbol}:`, error.message);
    return null;
  }

  return data?.created_at ? new Date(data.created_at) : null;
}

function shouldUseAiFromLastAlert(lastAlertDate) {
  if (!lastAlertDate || Number.isNaN(lastAlertDate.getTime())) {
    return true;
  }
  return Date.now() - lastAlertDate.getTime() > AI_THROTTLE_WINDOW_MS;
}

function formatWhatsAppMessage(stock, alert) {
  return `🚨 ALERT: ${alert.symbol}

Type: ${alert.type}
Price: ₹${round2(stock.current_price)}

AI Action: ${alert.ai_action}
Reason: ${alert.ai_reason}`;
}

async function wasWhatsAppSentRecently(symbol, type) {
  const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from("alerts")
    .select("id")
    .eq("symbol", symbol)
    .eq("type", type)
    .gte("created_at", since)
    .limit(1);

  if (error) {
    console.error("Duplicate check failed:", error.message);
    return false;
  }

  return (data ?? []).length > 0;
}

async function notifyWhatsAppIfEligible(stock, alert, aiUsed) {
  if (!WHATSAPP_ELIGIBLE_TYPES.has(alert.type)) {
    return;
  }

  if (!aiUsed && !CRITICAL_WHATSAPP_TYPES.has(alert.type)) {
    return;
  }

  const duplicateInWindow = await wasWhatsAppSentRecently(alert.symbol, alert.type);
  if (duplicateInWindow) {
    console.log(`Skipping WhatsApp duplicate for ${alert.symbol} ${alert.type}`);
    return;
  }

  const message = formatWhatsAppMessage(stock, alert);
  await sendWhatsAppMessage(message);
}

async function processAndStoreAlerts(stocks) {
  const pending = [];
  const stockByAlertKey = new Map();
  const aiUsedByAlertKey = new Map();
  const latestAlertBySymbol = new Map();

  for (const stock of stocks) {
    const candidates = buildAlertCandidates(stock);
    if (candidates.length === 0) {
      continue;
    }

    let lastAlertAt = latestAlertBySymbol.get(stock.symbol);
    if (lastAlertAt === undefined) {
      lastAlertAt = await getLatestAlertTimestamp(stock.symbol);
      latestAlertBySymbol.set(stock.symbol, lastAlertAt);
    }

    const aiAllowed = shouldUseAiFromLastAlert(lastAlertAt);
    let ai = null;
    if (aiAllowed) {
      console.log(`AI triggered for ${stock.symbol}`);
      ai = await analyzeStock(stock);
    } else {
      console.log(`AI skipped for ${stock.symbol} (within 15 min window)`);
    }

    for (const candidate of candidates) {
      const withAi = ai
        ? {
            ...candidate,
            ai_action: ai.action,
            ai_reason: ai.reason,
            confidence: ai.confidence,
            risk_level: ai.risk_level,
          }
        : {
            ...candidate,
            ai_action: null,
            ai_reason: null,
            confidence: null,
            risk_level: null,
          };
      const key = `${withAi.symbol}|${withAi.type}|${withAi.message}`;
      stockByAlertKey.set(key, stock);
      aiUsedByAlertKey.set(key, Boolean(ai));
      pending.push(withAi);
    }
  }

  if (pending.length === 0) {
    return [];
  }

  const { error } = await supabase.from("alerts").insert(pending);
  if (error) {
    // Backward-compatible fallback when alerts table is not yet extended.
    if (error.message.includes("ai_action")) {
      const legacyAlerts = pending.map(
        ({ symbol, type, message }) => ({ symbol, type, message }),
      );
      const { error: legacyError } = await supabase.from("alerts").insert(legacyAlerts);
      if (legacyError) {
        console.error("Failed to insert alerts:", legacyError.message);
        return [];
      }
      for (const legacy of legacyAlerts) {
        const key = `${legacy.symbol}|${legacy.type}|${legacy.message}`;
        const stock = stockByAlertKey.get(key);
        const aiUsed = aiUsedByAlertKey.get(key) === true;
        if (stock) {
          await notifyWhatsAppIfEligible(stock, legacy, aiUsed);
        }
      }
      return legacyAlerts;
    }

    console.error("Failed to insert alerts:", error.message);
    return [];
  }

  for (const alert of pending) {
    const key = `${alert.symbol}|${alert.type}|${alert.message}`;
    const stock = stockByAlertKey.get(key);
    const aiUsed = aiUsedByAlertKey.get(key) === true;
    if (stock) {
      await notifyWhatsAppIfEligible(stock, alert, aiUsed);
    }
  }

  return pending;
}

module.exports = {
  processAndStoreAlerts,
};
