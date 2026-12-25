const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.join(__dirname, "..");

test("reminders are stored and scheduled locally without server or push APIs", () => {
  const reminders = fs.readFileSync(path.join(root, "js/reminders.js"), "utf8");
  const serviceWorker = fs.readFileSync(path.join(root, "service-worker.js"), "utf8");
  assert.match(reminders, /KE\.Storage\.set/);
  assert.match(reminders, /setTimeout/);
  assert.match(reminders, /Notification\.requestPermission/);
  assert.doesNotMatch(reminders, /fetch\s*\(|pushManager|PushManager|\/api\/reminders/);
  assert.doesNotMatch(serviceWorker, /addEventListener\(["']push["']/);
  for(const endpoint of ["api/reminders/config.js", "api/reminders/schedule.js", "api/reminders/deliver.js"]){
    assert.equal(fs.existsSync(path.join(root, endpoint)), false, `${endpoint} should be removed`);
  }
});

test("the packaged mobile app uses local reminders too", () => {
  const reminders = fs.readFileSync(path.join(root, "www/js/reminders.js"), "utf8");
  const serviceWorker = fs.readFileSync(path.join(root, "www/service-worker.js"), "utf8");
  assert.doesNotMatch(reminders, /fetch\s*\(|pushManager|PushManager|\/api\/reminders/);
  assert.doesNotMatch(serviceWorker, /addEventListener\(["']push["']/);
});
