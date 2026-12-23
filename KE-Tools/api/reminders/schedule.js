const {
  ALLOWED_TOOLS,
  cancelScheduledMessage,
  getMissingEnvironment,
  getLocalDateKey,
  getNextLocalEightAm,
  getPublicUrl,
  getRequestBody,
  hasExpectedOrigin,
  isValidMessageId,
  isValidSubscription,
  isValidTimezone,
  publishScheduledReminder,
  sendJson,
} = require("../../lib/reminders");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { error: "Method not allowed." });
  }
  if (!hasExpectedOrigin(req)) {
    return sendJson(res, 403, { error: "Request origin is not allowed." });
  }
  if (getMissingEnvironment(["QSTASH_TOKEN", "TOOLNEST_PUBLIC_URL"]).length || !getPublicUrl()) {
    return sendJson(res, 503, { error: "Mobile reminders are not configured on the server yet." });
  }

  const body = getRequestBody(req);
  if (!body || typeof body !== "object") {
    return sendJson(res, 400, { error: "A valid JSON request is required." });
  }

  if (body.action === "cancel") {
    if (!isValidMessageId(body.messageId)) {
      return sendJson(res, 400, { error: "A valid reminder ID is required." });
    }
    try {
      await cancelScheduledMessage(body.messageId);
      return sendJson(res, 200, { cancelled: true });
    } catch (error) {
      console.error("Reminder cancellation failed:", error.message);
      return sendJson(res, 502, { error: error.message });
    }
  }

  if (body.action === "cancel-daily") {
    if (!isValidMessageId(body.messageId)) {
      return sendJson(res, 400, { error: "A valid daily reminder ID is required." });
    }
    try {
      await cancelScheduledMessage(body.messageId);
      return sendJson(res, 200, { cancelled: true });
    } catch (error) {
      console.error("Daily reminder cancellation failed:", error.message);
      return sendJson(res, 502, { error: error.message });
    }
  }

  if (body.action === "schedule-daily") {
    if (!isValidSubscription(body.subscription) || !isValidTimezone(body.timezone)) {
      return sendJson(res, 400, { error: "The daily reminder settings are invalid." });
    }
    if (body.previousMessageId && !isValidMessageId(body.previousMessageId)) {
      return sendJson(res, 400, { error: "The previous daily reminder ID is invalid." });
    }
    try {
      if (body.previousMessageId) {
        await cancelScheduledMessage(body.previousMessageId);
      }
      const dueAt = getNextLocalEightAm(Date.now(), body.timezone);
      const dailyDate = getLocalDateKey(dueAt, body.timezone);
      const messageId = await publishScheduledReminder({
        subscription: body.subscription,
        dueAt,
        kind: "daily",
        timezone: body.timezone,
        dailyDate,
      });
      return sendJson(res, 200, { messageId, dueAt, timezone: body.timezone, dailyDate });
    } catch (error) {
      console.error("Daily reminder scheduling failed:", error.message);
      return sendJson(res, 502, { error: error.message });
    }
  }

  if (body.action !== "schedule" ||
      !ALLOWED_TOOLS.has(body.toolId) ||
      !isValidSubscription(body.subscription) ||
      !Number.isSafeInteger(body.dueAt)) {
    return sendJson(res, 400, { error: "The reminder details are invalid." });
  }

  const now = Date.now();
  if (body.dueAt < now + 1000 || body.dueAt > now + (30 * 60 * 1000) + 60_000) {
    return sendJson(res, 400, { error: "The reminder time must be within 30 minutes." });
  }
  if (body.previousMessageId && !isValidMessageId(body.previousMessageId)) {
    return sendJson(res, 400, { error: "The previous reminder ID is invalid." });
  }

  try {
    if (body.previousMessageId) {
      await cancelScheduledMessage(body.previousMessageId);
    }
    const messageId = await publishScheduledReminder(body);
    return sendJson(res, 200, { messageId });
  } catch (error) {
    console.error("Reminder scheduling failed:", error.message);
    return sendJson(res, 502, { error: error.message });
  }
};

module.exports.config = { api: { bodyParser: { sizeLimit: "16kb" } } };
