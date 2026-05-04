const express = require("express");

const { sendWhatsAppMessage } = require("../services/whatsappService");

const router = express.Router();

router.get("/test-whatsapp", async (_req, res) => {
  const result = await sendWhatsAppMessage("Test alert from portfolio system");
  if (!result.sent) {
    return res.status(502).json({
      ok: false,
      message: "WhatsApp send failed",
      reason: result.reason,
    });
  }

  return res.json({
    ok: true,
    message: "WhatsApp test message sent",
    sid: result.sid,
  });
});

module.exports = router;
