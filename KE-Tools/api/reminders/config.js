const { getMissingEnvironment, getPublicUrl, sendJson } = require("../../lib/reminders");

module.exports = function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendJson(res, 405, { error: "Method not allowed." });
  }

  const missing = getMissingEnvironment([
    "QSTASH_TOKEN",
    "QSTASH_CURRENT_SIGNING_KEY",
    "QSTASH_NEXT_SIGNING_KEY",
    "VAPID_PUBLIC_KEY",
    "VAPID_PRIVATE_KEY",
    "VAPID_SUBJECT",
    "TOOLNEST_PUBLIC_URL",
  ]);
  if (missing.length || !getPublicUrl()) {
    return sendJson(res, 503, { error: "Mobile reminders are not configured on the server yet." });
  }

  return sendJson(res, 200, { publicKey: process.env.VAPID_PUBLIC_KEY });
};
