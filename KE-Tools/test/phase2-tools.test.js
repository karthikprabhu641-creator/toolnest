const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const PHASE2_IDS = [
  "mortgage-calculator","loan-amortization","retirement-savings","investment-return","calorie-intake",
  "macro-nutrient","vat-gst","salary-hourly","break-even","debt-payoff",
  "weather-dashboard","air-quality-checker","qr-code-scanner","barcode-scanner","device-specifications",
  "download-speed-test","browser-storage-analyzer","internet-ip-information","unit-price","url-security-checker",
  "kanban-board","meeting-agenda-builder","time-tracker","decision-matrix","project-priority-matrix",
  "meeting-notes-formatter","reading-list-manager","daily-journal","goal-milestone-tracker","project-cost-estimator",
  "sudoku","hangman","crossword-puzzle","number-puzzle","sliding-puzzle","trivia-challenge",
  "pattern-memory","word-scramble","battleship","card-matching-race",
];

test("Phase 2 registers exactly the planned tools", () => {
  const registrations = new Set();
  const KE = {
    Utils: {
      escapeHtml: value => String(value),
      formatBytes: value => String(value),
    },
    Storage: {
      get: () => null,
      set: () => true,
      remove: () => {},
    },
    registerTool(id){ registrations.add(id); },
  };
  const source = fs.readFileSync(path.join(__dirname, "../tools/phase2-tools.js"), "utf8");
  vm.runInNewContext(source, { window:{KE}, KE });
  assert.equal(registrations.size, 40);
  for(const id of PHASE2_IDS){
    assert.equal(registrations.has(id), true, `${id} should be registered`);
  }
});

test("Phase 2 registry entries match the implementation list", () => {
  const registry = fs.readFileSync(path.join(__dirname, "../js/search.js"), "utf8");
  for(const id of PHASE2_IDS){
    assert.match(registry, new RegExp(`id:"${id}"`), `${id} should exist in the registry`);
  }
});
