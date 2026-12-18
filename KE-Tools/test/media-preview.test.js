const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const KE = {};
const window = {KE};
const source = fs.readFileSync(path.join(__dirname, "../js/utils.js"), "utf8");
vm.runInNewContext(source, {window, KE});

test("classifies supported media previews by MIME type and filename", () => {
  const classify = KE.Utils.mediaPreviewKind;
  assert.equal(classify("output.pdf", {type:"application/octet-stream"}), "pdf");
  assert.equal(classify("output.jpg", {type:"image/jpeg"}), "image");
  assert.equal(classify("recording.m4a", {type:"audio/mp4"}), "audio");
  assert.equal(classify("clip.webm", {type:"video/webm;codecs=vp9"}), "video");
  assert.equal(classify("report.txt", {type:"text/plain"}), null);
});
