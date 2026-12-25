const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const PHASE1_IDS = [
  "citation-generator","gpa-requirement","assignment-time-estimator","semester-grade-simulator",
  "reading-comprehension-timer","formula-sheet","assignment-deadline-tracker","lab-report-builder",
  "plagiarism-risk-checklist","scholarship-eligibility","api-request-builder","api-response-formatter",
  "cron-expression-builder","cron-expression-explainer","http-status-reference","http-header-analyzer",
  "graphql-formatter","json-yaml-diff","env-variable-converter","regex-explanation",
  "meeting-time-planner","world-clock-dashboard","dst-calendar","sunrise-sunset","moon-phase",
  "shift-schedule","time-card","timezone-meeting-overlap","countdown-dashboard","recurring-date-scheduler",
  "language-detector","text-summarizer","sentiment-analyzer","grammar-style-checker",
  "word-cloud","keyword-extractor","readability-analyzer","text-transliteration","pronunciation-guide",
];

test("Phase 1 registers exactly the planned tools", () => {
  const registrations = new Set();
  const KE = {
    Utils: {
      escapeHtml: value => String(value),
    },
    registerTool(id){ registrations.add(id); },
  };
  const source = fs.readFileSync(path.join(__dirname, "../tools/phase1-tools.js"), "utf8");
  vm.runInNewContext(source, {
    window: { KE },
    KE,
  });

  assert.equal(registrations.size, 39);
  for(const id of PHASE1_IDS){
    assert.equal(registrations.has(id), true, `${id} should be registered`);
  }
});

test("the API request composer generates code instead of making network requests", () => {
  const source = fs.readFileSync(path.join(__dirname, "../tools/phase1-tools.js"), "utf8");
  assert.match(source, /Build request example/);
  assert.match(source, /ToolNest does not send requests/);
  assert.doesNotMatch(source, /fetch\s*\(\s*url\s*,\s*options\s*\)/);
  assert.doesNotMatch(source, /libretranslate\.com/);
});

test("Phase 1 registry entries match the implementation list", () => {
  const registry = fs.readFileSync(path.join(__dirname, "../js/search.js"), "utf8");
  for(const id of PHASE1_IDS){
    assert.match(registry, new RegExp(`id:"${id}"`), `${id} should exist in the registry`);
  }
});
