const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const KE = {};
const window = {KE};
const source = fs.readFileSync(path.join(__dirname, "../js/utils.js"), "utf8");
vm.runInNewContext(source, {window, KE, document:{}, navigator:{}, Blob, URL, Intl, Math, Number, String});

test("parses PDF page ranges without accepting out-of-bounds pages", () => {
  const utils = window.KE.Utils;
  assert.deepEqual(JSON.parse(JSON.stringify(utils.parsePageRange("1,3,5-7", 10))), [0, 2, 4, 5, 6]);
  assert.throws(() => utils.parsePageRange("1-999999999", 10), /out of range/);
  assert.throws(() => utils.parsePageRange("0", 10), /out of range/);
  assert.throws(() => utils.parsePageRange("1", 0), /no pages/);
});
