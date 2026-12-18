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

test("formats Roman page numbers and honors skipped covers and label wrappers", () => {
  const numbering = KE.PdfNumbering;
  assert.equal(numbering.toRomanNumeral(49), "XLIX");
  assert.equal(numbering.formatPdfPageNumber(9, "roman-lower"), "ix");
  assert.throws(() => numbering.toRomanNumeral(4000), /1 to 3,999/);

  assert.deepEqual(
    JSON.parse(JSON.stringify(numbering.buildLabels([0, 2, 4, 5], 1, {
      format:"page-total",
      skipFirst:true,
      prefix:"(",
      suffix:")",
    }))),
    [
      {pageIndex:2, number:1, label:"(Page 1 of 3)"},
      {pageIndex:4, number:2, label:"(Page 2 of 3)"},
      {pageIndex:5, number:3, label:"(Page 3 of 3)"},
    ],
  );
});

test("places custom number labels at a normalized page position and keeps them in bounds", () => {
  const place = KE.PdfNumbering.calculatePosition;
  assert.deepEqual(
    JSON.parse(JSON.stringify(place(600, 800, 40, 12, 20, 0.5, 0.5))),
    {x:280, y:394},
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(place(600, 800, 40, 12, 20, 0, 0))),
    {x:20, y:768},
  );
  assert.throws(() => place(100, 100, 80, 12, 20, 0.5, 0.5), /does not fit/);
});
