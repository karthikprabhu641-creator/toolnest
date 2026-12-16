const ALLOWED_TOOLS = new Set(["quick-notes", "checklist", "study-planner"]);
const PUSH_HOSTS = [
  "fcm.googleapis.com",
  "android.googleapis.com",
];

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

async function publishScheduledReminder({ subscription, toolId, dueAt }) {
  const publicUrl = getPublicUrl();
  const deliveryUrl = `${publicUrl}/api/reminders/deliver`;
  const encodedUrl = encodeURIComponent(deliveryUrl);
  const response = await fetch(`https://qstash.upstash.io/v2/publish/${encodedUrl}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.QSTASH_TOKEN}`,
      "Content-Type": "application/json",
      "Upstash-Not-Before": String(Math.ceil(dueAt / 1000)),
      "Upstash-Retries": "3",
      "Upstash-Label": `toolnest-${toolId}`,
    },
    body: JSON.stringify({ subscription, toolId }),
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
  getPublicUrl,
  getRequestBody,
  hasExpectedOrigin,
  isValidMessageId,
  isValidSubscription,
  publishScheduledReminder,
  sendJson,
};
