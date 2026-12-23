const { Receiver } = require("@upstash/qstash");
const webpush = require("web-push");
const {
  ALLOWED_TOOLS,
  getMissingEnvironment,
  getLocalDateKey,
  getNextLocalEightAm,
  getPublicUrl,
  publishScheduledReminder,
  isValidSubscription,
  isValidTimezone,
  sendJson,
} = require("../../lib/reminders");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { error: "Method not allowed." });
  }

  const missing = getMissingEnvironment([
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

  const chunks = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    totalBytes += chunk.length;
    if (totalBytes > 16 * 1024) {
      return sendJson(res, 413, { error: "Reminder payload is too large." });
    }
    chunks.push(chunk);
  }
  const rawBody = Buffer.concat(chunks).toString("utf8");
  const signature = req.headers["upstash-signature"];
  if (typeof signature !== "string") {
    return sendJson(res, 401, { error: "A valid QStash signature is required." });
  }

  const publicUrl = getPublicUrl();
  const receiver = new Receiver({
    currentSigningKey: process.env.QSTASH_CURRENT_SIGNING_KEY,
    nextSigningKey: process.env.QSTASH_NEXT_SIGNING_KEY,
  });
  let verified = false;
  try {
    verified = await receiver.verify({
      body: rawBody,
      signature,
      url: `${publicUrl}/api/reminders/deliver`,
    });
  } catch {
    verified = false;
  }
  if (!verified) {
    return sendJson(res, 401, { error: "The QStash signature is invalid." });
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return sendJson(res, 400, { error: "The reminder payload is invalid." });
  }
  if (!payload ||
      !isValidSubscription(payload.subscription) ||
      (payload.kind !== "daily" && !ALLOWED_TOOLS.has(payload.toolId)) ||
      (payload.kind === "daily" && (!isValidTimezone(payload.timezone) || typeof payload.dailyDate !== "string"))) {
    return sendJson(res, 400, { error: "The reminder payload is invalid." });
  }

  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT,
    process.env.VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY
  );
  try {
    await webpush.sendNotification(
      payload.subscription,
      JSON.stringify(payload.kind === "daily"
        ? { kind:"daily", timezone:payload.timezone, dailyDate:payload.dailyDate }
        : { toolId: payload.toolId }),
      { TTL: 3600, urgency: "normal" }
    );
    if (payload.kind === "daily") {
      try {
        const nextDueAt = getNextLocalEightAm(Date.now(), payload.timezone);
        const nextDailyDate = getLocalDateKey(nextDueAt, payload.timezone);
        await publishScheduledReminder({
          subscription: payload.subscription,
          dueAt: nextDueAt,
          kind: "daily",
          timezone: payload.timezone,
          dailyDate: nextDailyDate,
        });
      } catch (error) {
        console.error("Could not chain the next daily reminder:", error.message);
      }
    }
    return res.status(204).end();
  } catch (error) {
    if (error.statusCode === 404 || error.statusCode === 410) {
      return res.status(204).end();
    }
    console.error("Web Push delivery failed. Status:", error.statusCode || "network error");
    return sendJson(res, 502, { error: "The mobile notification could not be delivered." });
  }
};

module.exports.config = { api: { bodyParser: false } };
