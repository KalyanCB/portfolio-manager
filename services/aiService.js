const axios = require("axios");

function fallbackDecision(stockData) {
  const current = Number(stockData.current_price);
  const stop = Number(stockData.stop_loss);
  const target = Number(stockData.target_price);
  const pct = Number(stockData.percentage_change);

  if (Number.isFinite(stop) && current <= stop) {
    return {
      action: "EXIT",
      confidence: "HIGH",
      reason: "Price is at or below stop loss. Capital protection first.",
      risk_level: "HIGH",
    };
  }

  if (Number.isFinite(target) && current >= target) {
    return {
      action: "REDUCE",
      confidence: "HIGH",
      reason: "Target price reached. Lock in gains with partial reduction.",
      risk_level: "MEDIUM",
    };
  }

  if (Number.isFinite(pct) && pct < -3) {
    return {
      action: "EXIT",
      confidence: "MEDIUM",
      reason: "Position is weakening. Protect downside and monitor stop levels.",
      risk_level: "HIGH",
    };
  }

  return {
    action: "HOLD",
    confidence: "MEDIUM",
    reason: "No hard risk trigger is hit. Hold with discipline.",
    risk_level: "MEDIUM",
  };
}

function normalizeAction(action) {
  const allowed = new Set(["HOLD", "EXIT", "ADD", "REDUCE"]);
  const next = String(action || "").toUpperCase().trim();
  return allowed.has(next) ? next : "HOLD";
}

function normalizeLevel(value, allowed, fallback) {
  const next = String(value || "").toUpperCase().trim();
  return allowed.has(next) ? next : fallback;
}

async function analyzeStock(stockData) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return fallbackDecision(stockData);
  }

  const prompt = `You are a professional Indian equity swing trader and risk manager.

Your job is to analyze a stock position and give a clear, actionable decision.

You must strictly follow:
- Capital protection is highest priority
- Respect stop-loss strictly
- Avoid risky trades
- Be concise

STOCK DETAILS:
Symbol: ${stockData.symbol}
Time Horizon: ${stockData.time_horizon ?? "NA"}
Buy Price: ${stockData.buy_price}
Current Price: ${stockData.current_price}
Stop Loss: ${stockData.stop_loss ?? "NA"}
Target Price: ${stockData.target_price ?? "NA"}
Quantity: ${stockData.quantity}
Profit/Loss: ${stockData.profit_loss}
Percentage Change: ${stockData.percentage_change}
Momentum: ${stockData.momentum ?? "NA"}

DECISION RULES:
- If current <= stop_loss -> EXIT
- If current >= target -> REDUCE
- If profit > 8% and momentum weak -> REDUCE
- If near stop loss -> CAUTION or EXIT
- If stable -> HOLD
- If strong breakout -> ADD (low risk only)

OUTPUT STRICT JSON:
{
  "action": "HOLD | EXIT | ADD | REDUCE",
  "confidence": "HIGH | MEDIUM | LOW",
  "reason": "short explanation",
  "risk_level": "LOW | MEDIUM | HIGH"
}`;

  try {
    const { data } = await axios.post(
      "https://api.openai.com/v1/chat/completions",
      {
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: "Return only valid JSON." },
          { role: "user", content: prompt },
        ],
      },
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        timeout: 30_000,
      },
    );

    const raw = data?.choices?.[0]?.message?.content;
    const parsed = typeof raw === "string" ? JSON.parse(raw) : null;

    if (!parsed || typeof parsed !== "object") {
      return fallbackDecision(stockData);
    }

    return {
      action: normalizeAction(parsed.action),
      confidence: normalizeLevel(parsed.confidence, new Set(["HIGH", "MEDIUM", "LOW"]), "MEDIUM"),
      reason: String(parsed.reason || "No clear reason returned"),
      risk_level: normalizeLevel(parsed.risk_level, new Set(["LOW", "MEDIUM", "HIGH"]), "MEDIUM"),
    };
  } catch (_err) {
    return fallbackDecision(stockData);
  }
}

module.exports = {
  analyzeStock,
};
