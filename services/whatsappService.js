const twilio = require("twilio");

const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const fromNumber = process.env.TWILIO_WHATSAPP_NUMBER;
const toNumber = process.env.YOUR_PHONE_NUMBER;

const isConfigured = Boolean(accountSid && authToken && fromNumber && toNumber);
const client = isConfigured ? twilio(accountSid, authToken) : null;

async function sendWhatsAppMessage(message) {
  if (!isConfigured || !client) {
    console.error(
      "WhatsApp not configured. Missing TWILIO_ACCOUNT_SID/TWILIO_AUTH_TOKEN/TWILIO_WHATSAPP_NUMBER/YOUR_PHONE_NUMBER",
    );
    return { sent: false, reason: "not_configured" };
  }

  try {
    const response = await client.messages.create({
      from: fromNumber,
      to: toNumber,
      body: message,
    });
    console.log(`WhatsApp sent successfully: ${response.sid}`);
    return { sent: true, sid: response.sid };
  } catch (err) {
    console.error("WhatsApp send failed:", err.message);
    return { sent: false, reason: err.message || "unknown_error" };
  }
}

module.exports = {
  sendWhatsAppMessage,
};
