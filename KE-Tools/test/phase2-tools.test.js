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

function renderPhase2Tool(id){
  const implementations = new Map();
  const KE = {
    Utils: {
      escapeHtml: value => String(value),
      formatBytes: value => String(value),
      toast: () => {},
    },
    Storage: {
      get: () => null,
      set: () => true,
      remove: () => {},
    },
    registerTool(toolId, render){ implementations.set(toolId, render); },
  };
  const window = {KE};
  const source = fs.readFileSync(path.join(__dirname, "../tools/phase2-tools.js"), "utf8");
  vm.runInNewContext(source, {window, KE, navigator:{onLine:true}, fetch:() => { throw new Error("Unexpected network request"); }});
  const nodes = new Map();
  const container = {
    set innerHTML(value){ this.markup = value; },
    querySelector(selector){
      if(!nodes.has(selector)) nodes.set(selector, {value:"", textContent:"", onclick:null});
      return nodes.get(selector);
    },
  };
  implementations.get(id)(container);
  return {
    get(selector){
      if(!nodes.has(selector)) nodes.set(selector, {value:"", textContent:"", onclick:null});
      return nodes.get(selector);
    },
  };
}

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

test("external-data utilities use local calculations and browser estimates", () => {
  const source = fs.readFileSync(path.join(__dirname, "../tools/phase2-tools.js"), "utf8");
  assert.doesNotMatch(source, /fetch\s*\(/);
  assert.match(source, /heatIndex/);
  assert.match(source, /US AQI/);
  assert.match(source, /browser estimates, not a measured speed test/);
  assert.doesNotMatch(source, /open-meteo|ipapi\.co|picsum\.photos/i);
});

test("weather comfort and AQI tools calculate from user-entered values", () => {
  const weather = renderPhase2Tool("weather-dashboard");
  weather.get("#weather-temperature").value = "32";
  weather.get("#weather-humidity").value = "60";
  weather.get("#weather-wind").value = "10";
  weather.get("#weather-run").onclick();
  assert.match(weather.get("#weather-output").textContent, /Estimated heat index/);
  assert.match(weather.get("#weather-output").textContent, /Feels-like estimate:/);

  const aqi = renderPhase2Tool("air-quality-checker");
  aqi.get("#air-aqi").value = "155";
  aqi.get("#air-run").onclick();
  assert.match(aqi.get("#air-output").textContent, /Category: Unhealthy/);
  aqi.get("#air-aqi").value = "";
  aqi.get("#air-run").onclick();
  assert.match(aqi.get("#air-output").textContent, /whole-number AQI/);
});
