const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const KE = {};
const window = {KE};
const navigator = {};
const source = fs.readFileSync(path.join(__dirname, "../js/utils.js"), "utf8");
vm.runInNewContext(source, {window, KE, document:{}, navigator, Blob, File:require("node:buffer").File, URL, Intl, Math, Number, String});

test("parses PDF page ranges without accepting out-of-bounds pages", () => {
  const utils = window.KE.Utils;
  assert.deepEqual(JSON.parse(JSON.stringify(utils.parsePageRange("1,3,5-7", 10))), [0, 2, 4, 5, 6]);
  assert.throws(() => utils.parsePageRange("1-999999999", 10), /out of range/);
  assert.throws(() => utils.parsePageRange("0", 10), /out of range/);
  assert.throws(() => utils.parsePageRange("1", 0), /no pages/);
});

test("sanitizes custom filenames and keeps the generated file extension", () => {
  const utils = window.KE.Utils;
  assert.equal(utils.sanitizeFilenameBase("  report/name?.pdf  ", ".pdf"), "report-name-");
  assert.equal(utils.sanitizeFilenameBase("   "), "");
  assert.equal(utils.sanitizeFilenameBase("quarterly report", ".pdf"), "quarterly report");
});

test("shares generated output files when the browser supports file sharing", async () => {
  const utils = window.KE.Utils;
  let shared;
  navigator.canShare = ({files}) => files.length === 1 && files[0].type === "application/pdf";
  navigator.share = async data => { shared = data; };

  await utils.shareBlob("edited.pdf", new Blob(["pdf"], {type:"application/pdf"}));

  assert.equal(shared.title, "edited.pdf");
  assert.equal(shared.files[0].name, "edited.pdf");
  assert.equal(shared.files[0].type, "application/pdf");
  assert.equal(shared.text, "Created with ToolNest");

  navigator.canShare = () => false;
  await assert.rejects(
    utils.shareBlob("edited.pdf", new Blob(["pdf"], {type:"application/pdf"})),
    /cannot share this file type/,
  );
});
