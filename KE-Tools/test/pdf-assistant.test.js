const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function loadCore(){
  const registrations = [];
  const KE = {
    registerTool(id, render){ registrations.push({id,render}); },
  };
  const window = {KE};
  const source = fs.readFileSync(path.join(__dirname, "../tools/pdf/assistant.js"), "utf8");
  vm.runInNewContext(source, {window, KE});
  return {core:window.KE.PdfAssistantCore, registrations, source};
}

test("PDF insights registers as a local PDF tool without a provider endpoint", () => {
  const {registrations, source} = loadCore();
  const registry = fs.readFileSync(path.join(__dirname, "../js/search.js"), "utf8");
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, "../tools/module-manifest.json"), "utf8"));
  assert.equal(registrations[0].id, "pdf-insights");
  assert.match(registry, /id:"pdf-insights"/);
  assert.equal(manifest["pdf-insights"], "tools/pdf/assistant.js");
  assert.doesNotMatch(source, /fetch\s*\(|\/api\/pdf\/assistant|PDF_AI_API_KEY|UPSTASH/);
});

test("page text formatting omits blank pages and reports truncation", () => {
  const {core} = loadCore();
  const formatted = core.formatPdfAssistantPages([
    {pageNumber:1, text:"  "},
    {pageNumber:2, text:"A useful sentence."},
  ], 80);
  assert.equal(formatted.text, "--- Page 2 ---\nA useful sentence.");
  assert.equal(formatted.truncated, false);
  assert.equal(core.formatPdfAssistantPages([{pageNumber:1,text:"Long text"}], 10).truncated, true);
});

test("summaries and action-item suggestions retain page references", () => {
  const {core} = loadCore();
  const text = [
    "--- Page 1 ---",
    "The report describes a useful project and its objectives. The team reviewed the project scope.",
    "--- Page 3 ---",
    "Submit the completed report by Friday. The project includes a useful review process.",
  ].join("\n");
  assert.match(core.summarizePdfText(text, 10), /\[Page 1\]/);
  assert.match(core.extractPdfActionItems(text), /\[Page 3\].*Submit the completed report by Friday/);
});

test("passage search finds source sentences instead of generating an answer", () => {
  const {core} = loadCore();
  const result = core.findPdfPassages(
    "--- Page 8 ---\nThe final application deadline is June 15.",
    "When is the application deadline?"
  );
  assert.match(result, /\[Page 8\] The final application deadline is June 15\./);
  assert.match(core.findPdfPassages("No matching text.", "quantum").toLowerCase(), /no matching passage/);
});
