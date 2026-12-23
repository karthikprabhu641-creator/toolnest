const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const PHASE4_IDS = [
  "pdf-table-extractor","pdf-link-extractor","pdf-attachment-extractor","pdf-form-field-finder",
  "pdf-form-filler","pdf-text-redactor","pdf-compare","pdf-page-size-normalizer",
  "pdf-scan-deskewer","pdf-batch-page-exporter",
];

test("Phase 4 registers exactly the planned tools", () => {
  const registrations = new Set();
  const KE = {
    Utils: {
      escapeHtml:value=>String(value),
      parsePageRange:()=>[],
      downloadBlob:()=>{},
      downloadText:()=>{},
      copyToClipboard:()=>Promise.resolve(),
      toast:()=>{},
    },
    registerTool(id){ registrations.add(id); },
  };
  const source=fs.readFileSync(path.join(__dirname,"../tools/phase4-tools.js"),"utf8");
  vm.runInNewContext(source,{window:{KE},KE});
  assert.equal(registrations.size,10);
  for(const id of PHASE4_IDS) assert.equal(registrations.has(id),true,`${id} should be registered`);
});

test("Phase 4 registry entries match the implementation list", () => {
  const registry=fs.readFileSync(path.join(__dirname,"../js/search.js"),"utf8");
  for(const id of PHASE4_IDS) assert.match(registry,new RegExp(`id:"${id}"`),`${id} should exist in the registry`);
});

test("Phase 4 table extraction orders text into rows and escapes CSV", () => {
  const KE={Utils:{escapeHtml:value=>String(value),parsePageRange:()=>[],toast:()=>{}},registerTool(){}};
  const source=fs.readFileSync(path.join(__dirname,"../tools/phase4-tools.js"),"utf8");
  vm.runInNewContext(source,{window:{KE},KE});
  const rows=KE.PdfPhase4.tableFromItems([
    {text:"B",x:100,y:200},{text:"A",x:10,y:200},{text:"C",x:10,y:180},
  ]);
  assert.deepEqual(JSON.parse(JSON.stringify(rows)),[["A","B"],["C"]]);
  assert.equal(KE.PdfPhase4.escapeCsv('Hello, "world"'),'\"Hello, \"\"world\"\"\"');
});
