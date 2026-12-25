const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.join(__dirname, "..");

test("notification controls and runtime have been removed from both app versions", () => {
  for(const file of [
    "index.html",
    "js/router.js",
    "tools/extra-tools.js",
    "service-worker.js",
    "www/index.html",
    "www/js/router.js",
    "www/tools/extra-tools.js",
    "www/service-worker.js",
  ]){
    const source = fs.readFileSync(path.join(root, file), "utf8");
    assert.doesNotMatch(source, /KE\.Reminders|js\/reminders\.js|Notification\.requestPermission|showNotification|notificationclick/);
  }
  for(const file of ["js/reminders.js", "www/js/reminders.js"]){
    assert.equal(fs.existsSync(path.join(root, file)), false, `${file} should be removed`);
  }
});
