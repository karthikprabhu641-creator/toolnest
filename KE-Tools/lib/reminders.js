const ALLOWED_TOOLS = new Set(["quick-notes", "checklist", "study-planner"]);
const PUSH_HOSTS = [
  "fcm.googleapis.com",
  "android.googleapis.com",
];

function isValidTimezone(value) {
  if (typeof value !== "string" || value.length > 100) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value }).format();
    return true;
  } catch {
    return false;
  }
}

function getTimeZoneParts(epochMs, timezone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(epochMs));
  const values = {};
  for (const part of parts) {
    if (part.type !== "literal") values[part.type] = part.value;
  }
  return values;
}

function localEightAmToEpoch(year, month, day, timezone) {
  const desired = Date.UTC(year, month - 1, day, 8, 0, 0);
  let guess = desired;
  for (let index = 0; index < 4; index++) {
    const parts = getTimeZoneParts(guess, timezone);
    const representedLocalAsUtc = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
      Number(parts.second)
    );
    const offset = representedLocalAsUtc - guess;
    const corrected = desired - offset;
    if (corrected === guess) break;
    guess = corrected;
  }
  return guess;
}

function getNextLocalEightAm(nowMs, timezone) {
  if (!isValidTimezone(timezone)) throw new Error("The reminder time zone is invalid.");
  const now = getTimeZoneParts(nowMs, timezone);
  const today = new Date(Date.UTC(Number(now.year), Number(now.month) - 1, Number(now.day)));
  const hasPassedEight =
    Number(now.hour) > 8 ||
    (Number(now.hour) === 8 && (Number(now.minute) > 0 || Number(now.second) > 0));
  if (hasPassedEight) today.setUTCDate(today.getUTCDate() + 1);
  const target = localEightAmToEpoch(
    today.getUTCFullYear(),
    today.getUTCMonth() + 1,
    today.getUTCDate(),
    timezone
  );
  if (target <= nowMs) {
    today.setUTCDate(today.getUTCDate() + 1);
    return localEightAmToEpoch(
      today.getUTCFullYear(),
      today.getUTCMonth() + 1,
      today.getUTCDate(),
      timezone
    );
  }
  return target;
}

function getLocalDateKey(epochMs, timezone) {
  if (!isValidTimezone(timezone)) throw new Error("The reminder time zone is invalid.");
  const parts = getTimeZoneParts(epochMs, timezone);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function getPublicUrl() {
  const value = process.env.TOOLNEST_PUBLIC_URL;
  if (!value) return null;

  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.pathname !== "/" || url.search || url.hash) return null;
    return url.origin;
  } catch {
    return null;
  }
}

function getMissingEnvironment(names) {
  return names.filter(name => !process.env[name]);
}

function sendJson(res, status, body) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.status(status).json(body);
}

function hasExpectedOrigin(req) {
  const expectedOrigin = getPublicUrl();
  return !!expectedOrigin && req.headers.origin === expectedOrigin;
}

function getRequestBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch {
      return null;
    }
  }
  return null;
}

function isAllowedPushEndpoint(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
    const host = url.hostname.toLowerCase();
    return PUSH_HOSTS.includes(host) ||
      host.endsWith(".push.apple.com") ||
      host.endsWith(".push.services.mozilla.com") ||
      host.endsWith(".notify.windows.com");
  } catch {
    return false;
  }
}

function isValidSubscription(subscription) {
  return !!subscription &&
    typeof subscription === "object" &&
    typeof subscription.endpoint === "string" &&
    subscription.endpoint.length <= 2048 &&
    isAllowedPushEndpoint(subscription.endpoint) &&
    !!subscription.keys &&
    typeof subscription.keys.p256dh === "string" &&
    subscription.keys.p256dh.length <= 256 &&
    typeof subscription.keys.auth === "string" &&
    subscription.keys.auth.length <= 256;
}

function isValidMessageId(value) {
  return typeof value === "string" && /^[A-Za-z0-9_-]{1,160}$/.test(value);
}

async function cancelScheduledMessage(messageId) {
  if (!isValidMessageId(messageId)) {
    throw new Error("Invalid reminder message ID.");
  }

  const response = await fetch(`https://qstash.upstash.io/v2/messages/${encodeURIComponent(messageId)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${process.env.QSTASH_TOKEN}` },
  });
  if (response.status === 404 || response.ok) return;

  console.error("QStash could not cancel a pending reminder. Status:", response.status);
  throw new Error("The reminder service could not cancel the previous alert.");
}

async function publishScheduledReminder({ subscription, toolId, dueAt, kind = "tool", timezone = "", dailyDate = "" }) {
  const publicUrl = getPublicUrl();
  const deliveryUrl = `${publicUrl}/api/reminders/deliver`;
  const encodedUrl = encodeURIComponent(deliveryUrl);
  const payload = kind === "daily"
    ? { kind: "daily", subscription, timezone, dailyDate }
    : { subscription, toolId };
  const response = await fetch(`https://qstash.upstash.io/v2/publish/${encodedUrl}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.QSTASH_TOKEN}`,
      "Content-Type": "application/json",
      "Upstash-Not-Before": String(Math.ceil(dueAt / 1000)),
      "Upstash-Retries": "3",
      "Upstash-Label": `toolnest-${toolId}`,
    },
    body: JSON.stringify(kind === "daily" ? payload : { subscription, toolId }),
  });

  if (!response.ok) {
    console.error("QStash could not schedule a reminder. Status:", response.status);
    throw new Error("The reminder service could not schedule the alert.");
  }

  const result = await response.json();
  if (!result || typeof result.messageId !== "string" || !isValidMessageId(result.messageId)) {
    console.error("QStash returned an invalid reminder message ID.");
    throw new Error("The reminder service returned an invalid response.");
  }
  return result.messageId;
}

module.exports = {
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
};
