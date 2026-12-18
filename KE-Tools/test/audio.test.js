const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const registrations = {};
const KE = {
  Utils: {},
  registerTool(id, render){
    registrations[id] = render;
  },
};
const window = {KE};
const source = fs.readFileSync(path.join(__dirname, "../tools/audio/audio.js"), "utf8");
vm.runInNewContext(source, {
  window,
  KE,
  Blob,
  ArrayBuffer,
  DataView,
  Float32Array,
  Uint8Array,
  Math,
  Number,
  Error,
});

const audio = KE.AudioCore;

function buffer(channels, sampleRate = 4){
  return audio.makeBuffer(channels.map(channel => Float32Array.from(channel)), sampleRate);
}

test("validates audio buffer sample rates", () => {
  assert.throws(() => audio.makeBuffer([Float32Array.from([1])], 0), /Sample rate/);
  assert.throws(() => audio.makeBuffer([Float32Array.from([1])], 192001), /Sample rate/);
});

test("registers all requested audio tools", () => {
  assert.equal(Object.keys(registrations).length, 16);
  for(const id of [
    "audio-trim", "audio-merge", "audio-split", "audio-reverse", "ringtone-maker",
    "audio-volume", "audio-fade", "audio-speed", "audio-pitch", "audio-noise-removal",
    "audio-silence-removal", "audio-converter", "audio-compressor", "voice-recorder",
    "speech-to-text", "vocal-separator",
  ]){
    assert.equal(typeof registrations[id], "function", `${id} should be registered`);
  }
});

test("trims, reverses, and rejects invalid audio ranges", () => {
  const input = buffer([[0, 0.25, 0.5, 0.75]]);
  assert.deepEqual([...audio.sliceBuffer(input, 0.25, 0.75).getChannelData(0)], [0.25, 0.5]);
  assert.deepEqual([...audio.reverseBuffer(input).getChannelData(0)], [0.75, 0.5, 0.25, 0]);
  assert.throws(() => audio.sliceBuffer(input, 1.1, 1.2), /time range/);
});

test("merges files with different sample rates and converts stereo to mono", () => {
  const merged = audio.mergeBuffers([
    buffer([[0, 1]], 2),
    buffer([[0.5, 0.5], [-0.5, -0.5]], 4),
  ]);
  assert.equal(merged.sampleRate, 4);
  assert.equal(merged.numberOfChannels, 2);
  assert.equal(merged.duration, 1.5);
  const mono = audio.resampleBuffer(merged, 4, 1);
  assert.equal(mono.numberOfChannels, 1);
  assert.equal(mono.length, 6);
  assert.equal(mono.getChannelData(0)[4], 0);
});

test("applies gain and fades and changes duration with playback rate", () => {
  const input = buffer([[0.5, 0.5, 0.5, 0.5]]);
  assert.deepEqual([...audio.applyGain(input, 2).getChannelData(0)], [1, 1, 1, 1]);
  assert.deepEqual([...audio.applyFade(input, 0.5, 0.5).getChannelData(0)], [0, 0.25, 0.5, 0.25]);
  const faster = audio.changeRate(buffer([[0, 1, 2, 3]]), 2);
  assert.equal(faster.duration, 0.5);
  assert.deepEqual([...faster.getChannelData(0)], [0, 2]);
});

test("removes sustained silence while preserving short quiet gaps", () => {
  const input = buffer([[1, 1, 0, 0, 0, 0, 0, 0, 1, 1]], 100);
  const output = audio.removeSilence(input, -20, 0.05);
  assert.equal(output.length, 4);
  assert.deepEqual([...output.getChannelData(0)], [1, 1, 1, 1]);
});

test("exports valid 16-bit PCM WAV data", async () => {
  const blob = audio.encodeWav(buffer([[-1, 0, 1]], 8000));
  assert.equal(blob.type, "audio/wav");
  assert.equal(blob.size, 50);
  const view = new DataView(await blob.arrayBuffer());
  assert.equal(String.fromCharCode(...new Uint8Array(view.buffer, 0, 4)), "RIFF");
  assert.equal(String.fromCharCode(...new Uint8Array(view.buffer, 8, 4)), "WAVE");
  assert.equal(view.getUint32(24, true), 8000);
  assert.equal(view.getInt16(44, true), -32768);
  assert.equal(view.getInt16(46, true), 0);
  assert.equal(view.getInt16(48, true), 32767);
});

test("separates center and side stereo signals and rejects mono input", () => {
  const separated = audio.splitStereo(buffer([[1, -1], [1, 1]]));
  assert.deepEqual([...separated.vocals.getChannelData(0)], [1, 0]);
  assert.deepEqual([...separated.instrumental.getChannelData(0)], [0, -1]);
  assert.throws(() => audio.splitStereo(buffer([[1, 0]])), /stereo/);
});
