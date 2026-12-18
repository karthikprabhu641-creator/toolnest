const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const registrations = {};
const KE = {
  Utils:{},
  registerTool(id, render){
    registrations[id] = render;
  },
};
const window = {KE};
const source = fs.readFileSync(path.join(__dirname, "../tools/pdf/suite.js"), "utf8");
vm.runInNewContext(source, {window, KE});

test("registers the requested PDF editor and utility tools", () => {
  for(const id of [
    "pdf-editor",
    "write-document",
    "pdf-compress",
    "scan-to-pdf",
    "pdf-ocr",
    "pdf-password-protect",
  ]){
    assert.equal(typeof registrations[id], "function", `${id} should be registered`);
  }
});

test("maps pointer positions into PDF points with a bottom-left origin", () => {
  assert.deepEqual(
    JSON.parse(JSON.stringify(KE.PdfCore.pointerToPagePoint(45, 30, 90, 60, 612, 792))),
    {x:306, y:396},
  );
});

test("creates shape annotations with normalized bounds and preserves arrow direction", () => {
  assert.deepEqual(
    JSON.parse(JSON.stringify(KE.PdfCore.makeShapeAnnotation(
      "rectangle", {x:10, y:30}, {x:60, y:5}, "#ff0000", 3
    ))),
    {type:"rectangle", x:10, y:5, width:50, height:25, color:"#ff0000", strokeWidth:3},
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(KE.PdfCore.makeShapeAnnotation(
      "arrow", {x:10, y:30}, {x:60, y:5}, "#000000", 2
    ))),
    {type:"arrow", x1:10, y1:30, x2:60, y2:5, color:"#000000", strokeWidth:2},
  );
  assert.throws(() => KE.PdfCore.makeShapeAnnotation("circle", {x:0, y:0}, {x:1, y:1}, "#000000", 2), /valid shape/);
});

test("validates password length and confirmation", () => {
  assert.equal(KE.PdfCore.validatePassword("local-pass-1", "local-pass-1"), "local-pass-1");
  assert.throws(() => KE.PdfCore.validatePassword("short", "short"), /at least 8 characters/);
  assert.throws(() => KE.PdfCore.validatePassword("correct-horse", "different"), /do not match/);
});

test("builds a password-protected PDF definition with page breaks", () => {
  const definition = JSON.parse(JSON.stringify(
    KE.PdfCore.buildProtectedDefinition(["data:image/jpeg;base64,abc", "data:image/jpeg;base64,def"], 612, 792, "local-pass-1"),
  ));
  assert.equal(definition.userPassword, "local-pass-1");
  assert.equal(definition.version, "1.7");
  assert.deepEqual(definition.pageSize, {width:612, height:792});
  assert.equal(definition.content.length, 2);
  assert.equal(definition.content[0].pageBreak, "after");
  assert.equal(definition.content[1].pageBreak, undefined);
});

test("swaps scanned image dimensions for quarter-turn rotations", () => {
  const getSize = KE.PdfCore.getScannerCanvasSize;
  assert.deepEqual(JSON.parse(JSON.stringify(getSize(1200, 800, 0))), {width:1200, height:800});
  assert.deepEqual(JSON.parse(JSON.stringify(getSize(1200, 800, 90))), {width:800, height:1200});
  assert.deepEqual(JSON.parse(JSON.stringify(getSize(1200, 800, 270))), {width:800, height:1200});
  assert.deepEqual(JSON.parse(JSON.stringify(getSize(1200, 800, 180))), {width:1200, height:800});
  assert.throws(() => getSize(1200, 800, 45), /valid scanned image size and rotation/);
});
