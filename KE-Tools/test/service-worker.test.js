const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../service-worker.js"), "utf8");

function installWithCaches(existingCaches){
  const listeners = new Map();
  let skipWaitingCalls = 0;
  const self = {
    addEventListener(type, handler){ listeners.set(type, handler); },
    skipWaiting(){ skipWaitingCalls++; return Promise.resolve(); },
  };
  const caches = {
    open:async() => ({addAll:async() => {}}),
    keys:async() => existingCaches,
  };
  vm.runInNewContext(source, {
    self,
    caches,
    Request:function(url, options){ this.url = url; this.options = options; },
  });
  let installComplete;
  listeners.get("install")({waitUntil(promise){ installComplete = promise; }});
  return installComplete.then(() => skipWaitingCalls);
}

test("activates automatically for clients older than the update prompt", async () => {
  assert.equal(await installWithCaches(["ke-tools-v58", "ke-tools-v42"]), 1);
});

test("waits for user approval when an update-prompt client is installed", async () => {
  assert.equal(await installWithCaches(["ke-tools-v59"]), 0);
});
