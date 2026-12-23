const assert = require("node:assert/strict");
const test = require("node:test");
const {
  cancelScheduledMessage,
  getLocalDateKey,
  getNextLocalEightAm,
  isValidSubscription,
  publishScheduledReminder,
} = require("../lib/reminders");
const scheduleHandler = require("../api/reminders/schedule");

const subscription = {
  endpoint: "https://fcm.googleapis.com/fcm/send/test-subscription",
  keys: { p256dh: "test-public-key", auth: "test-auth-key" },
};

function createResponse(){
  return {
    headers: {},
    statusCode: 0,
    body: null,
    setHeader(name, value){ this.headers[name] = value; },
    status(code){ this.statusCode = code; return this; },
    json(body){ this.body = body; return this; },
    end(){ return this; },
  };
}

test("accepts supported HTTPS push subscriptions and rejects unsafe endpoints", () => {
  assert.equal(isValidSubscription(subscription), true);
  assert.equal(isValidSubscription({
    ...subscription,
    endpoint: "http://fcm.googleapis.com/fcm/send/test",
  }), false);
  assert.equal(isValidSubscription({
    ...subscription,
    endpoint: "https://127.0.0.1/internal",
  }), false);
});

test("rejects reminder scheduling requests from other origins", async () => {
  const res = createResponse();
  await scheduleHandler({
    method: "POST",
    headers: { origin: "https://attacker.example" },
    body: {},
  }, res);

  assert.equal(res.statusCode, 403);
});

test("rejects scheduling tools outside the supported allowlist", async () => {
  const previousEnvironment = {
    QSTASH_TOKEN: process.env.QSTASH_TOKEN,
    TOOLNEST_PUBLIC_URL: process.env.TOOLNEST_PUBLIC_URL,
  };
  process.env.QSTASH_TOKEN = "test-token";
  process.env.TOOLNEST_PUBLIC_URL = "https://toolnest.example";
  const res = createResponse();

  try {
    await scheduleHandler({
      method: "POST",
      headers: { origin: "https://toolnest.example" },
      body: {
        action: "schedule",
        toolId: "unknown-tool",
        subscription,
        dueAt: Date.now() + 30 * 60 * 1000,
      },
    }, res);
  } finally {
    if (previousEnvironment.QSTASH_TOKEN === undefined) delete process.env.QSTASH_TOKEN;
    else process.env.QSTASH_TOKEN = previousEnvironment.QSTASH_TOKEN;
    if (previousEnvironment.TOOLNEST_PUBLIC_URL === undefined) delete process.env.TOOLNEST_PUBLIC_URL;
    else process.env.TOOLNEST_PUBLIC_URL = previousEnvironment.TOOLNEST_PUBLIC_URL;
  }

  assert.equal(res.statusCode, 400);
});

test("publishes only the tool ID and subscription at the requested time", async () => {
  const originalFetch = global.fetch;
  let requestUrl = "";
  let requestOptions;
  global.fetch = async (url, options) => {
    requestUrl = url;
    requestOptions = options;
    return { ok: true, json: async () => ({ messageId: "msg_test-123" }) };
  };
  const previousEnvironment = {
    QSTASH_TOKEN: process.env.QSTASH_TOKEN,
    TOOLNEST_PUBLIC_URL: process.env.TOOLNEST_PUBLIC_URL,
  };
  process.env.QSTASH_TOKEN = "test-token";
  process.env.TOOLNEST_PUBLIC_URL = "https://toolnest.example";
  const dueAt = Date.now() + 30 * 60 * 1000;

  try {
    const messageId = await publishScheduledReminder({
      subscription,
      toolId: "quick-notes",
      dueAt,
    });
    assert.equal(messageId, "msg_test-123");
    assert.match(requestUrl, /api%2Freminders%2Fdeliver/);
    assert.equal(requestOptions.headers["Upstash-Not-Before"], String(Math.ceil(dueAt / 1000)));
    assert.deepEqual(JSON.parse(requestOptions.body), { subscription, toolId: "quick-notes" });
  } finally {
    global.fetch = originalFetch;
    if (previousEnvironment.QSTASH_TOKEN === undefined) delete process.env.QSTASH_TOKEN;
    else process.env.QSTASH_TOKEN = previousEnvironment.QSTASH_TOKEN;
    if (previousEnvironment.TOOLNEST_PUBLIC_URL === undefined) delete process.env.TOOLNEST_PUBLIC_URL;
    else process.env.TOOLNEST_PUBLIC_URL = previousEnvironment.TOOLNEST_PUBLIC_URL;
  }
});

test("schedules a server-owned daily 8 AM reminder", async () => {
  const originalFetch = global.fetch;
  let scheduledBody;
  global.fetch = async (url, options) => {
    scheduledBody = JSON.parse(options.body);
    return { ok:true, json:async()=>({ messageId:"msg_daily-123" }) };
  };
  const previousEnvironment = {
    QSTASH_TOKEN: process.env.QSTASH_TOKEN,
    TOOLNEST_PUBLIC_URL: process.env.TOOLNEST_PUBLIC_URL,
  };
  process.env.QSTASH_TOKEN="test-token";
  process.env.TOOLNEST_PUBLIC_URL="https://toolnest.example";
  const res=createResponse();
  try {
    await scheduleHandler({
      method:"POST",
      headers:{origin:"https://toolnest.example"},
      body:{action:"schedule-daily",subscription,timezone:"Asia/Kolkata"},
    },res);
  } finally {
    global.fetch=originalFetch;
    if(previousEnvironment.QSTASH_TOKEN===undefined)delete process.env.QSTASH_TOKEN;else process.env.QSTASH_TOKEN=previousEnvironment.QSTASH_TOKEN;
    if(previousEnvironment.TOOLNEST_PUBLIC_URL===undefined)delete process.env.TOOLNEST_PUBLIC_URL;else process.env.TOOLNEST_PUBLIC_URL=previousEnvironment.TOOLNEST_PUBLIC_URL;
  }
  assert.equal(res.statusCode,200);
  assert.equal(scheduledBody.kind,"daily");
  assert.equal(scheduledBody.subscription.endpoint,subscription.endpoint);
  assert.equal(scheduledBody.timezone,"Asia/Kolkata");
});

test("calculates the next 8 AM in an IANA device timezone", () => {
  const now = Date.parse("2026-12-23T03:00:00Z"); // 8:30 AM in Asia/Kolkata
  const dueAt = getNextLocalEightAm(now, "Asia/Kolkata");
  assert.equal(getLocalDateKey(dueAt, "Asia/Kolkata"), "2026-12-24");
  assert.equal(new Date(dueAt).toISOString(), "2026-12-24T02:30:00.000Z");

  const beforeEight = Date.parse("2026-12-23T01:00:00Z"); // 6:30 AM in Asia/Kolkata
  assert.equal(
    new Date(getNextLocalEightAm(beforeEight, "Asia/Kolkata")).toISOString(),
    "2026-12-23T02:30:00.000Z"
  );
});

test("treats an already-delivered QStash message as cancelled", async () => {
  const originalFetch = global.fetch;
  const previousToken = process.env.QSTASH_TOKEN;
  global.fetch = async () => ({ status: 404, ok: false });
  process.env.QSTASH_TOKEN = "test-token";

  try {
    await assert.doesNotReject(cancelScheduledMessage("msg_test-123"));
  } finally {
    global.fetch = originalFetch;
    if (previousToken === undefined) delete process.env.QSTASH_TOKEN;
    else process.env.QSTASH_TOKEN = previousToken;
  }
});
