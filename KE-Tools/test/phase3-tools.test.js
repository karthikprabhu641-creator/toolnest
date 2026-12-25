const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const PHASE3_IDS = [
  "exif-metadata-viewer","background-remover","image-collage-maker","meme-caption-generator",
  "image-annotation-tool","batch-image-renamer","image-border-padding","image-upscaler",
  "pixel-art-maker","image-format-inspector","audio-bpm-detector","audio-key-detector",
  "audio-loudness-analyzer","audio-loudness-normalizer","podcast-chapter-builder",
  "multi-track-audio-mixer","audio-looper","audio-room-reverb","audio-pitch-monitor",
  "audio-transcription-translator",
];

test("Phase 3 registers exactly the planned tools", () => {
  const registrations = new Set();
  const KE = {
    Utils: {
      escapeHtml: value => String(value),
      formatBytes: value => String(value),
      downloadBlob: () => {},
      downloadText: () => {},
      readFileAsDataURL: () => Promise.resolve(""),
      loadImage: () => Promise.resolve({}),
    },
    registerTool(id){ registrations.add(id); },
  };
  const source = fs.readFileSync(path.join(__dirname, "../tools/phase3-tools.js"), "utf8");
  vm.runInNewContext(source, { window:{KE}, KE });
  assert.equal(registrations.size, 20);
  for(const id of PHASE3_IDS){
    assert.equal(registrations.has(id), true, `${id} should be registered`);
  }
});

test("Phase 3 registry entries match the implementation list", () => {
  const registry = fs.readFileSync(path.join(__dirname, "../js/search.js"), "utf8");
  for(const id of PHASE3_IDS){
    assert.match(registry, new RegExp(`id:"${id}"`), `${id} should exist in the registry`);
  }
});

test("speech transcription no longer calls a translation API", () => {
  const source = fs.readFileSync(path.join(__dirname, "../tools/phase3-tools.js"), "utf8");
  assert.doesNotMatch(source, /fetch\s*\(|libretranslate\.com/);
  assert.match(source, /Speech Transcription|Start transcription/);
});
