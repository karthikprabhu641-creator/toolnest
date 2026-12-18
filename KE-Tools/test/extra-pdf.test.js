const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const registrations = {};
const KE = {
  Utils:{escapeHtml:value=>String(value)},
  registerTool(id, render){ registrations[id] = render; },
};
const window = {KE};
const source = fs.readFileSync(path.join(__dirname, "../tools/extra-tools.js"), "utf8");
vm.runInNewContext(source, {window, KE});

test("registers PDF metadata editing and watermarking tools", () => {
  for(const id of ["pdf-metadata", "pdf-watermark", "pdf-page-numbers"]){
    assert.equal(typeof registrations[id], "function", `${id} should be registered`);
  }
});
