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
const source = fs.readFileSync(path.join(__dirname, "../tools/video/video.js"), "utf8");
vm.runInNewContext(source, {
  window,
  KE,
  Blob,
  Uint8Array,
  Map,
  Math,
  Number,
  Error,
});

const video = KE.VideoCore;

test("registers all requested video tools", () => {
  assert.equal(Object.keys(registrations).length, 17);
  for(const id of [
    "video-trim", "video-merge", "video-crop", "video-rotate", "video-speed",
    "video-subtitles", "video-music", "video-text", "video-logo", "video-compressor",
    "video-converter", "video-to-gif", "video-shorts-resize", "screen-recorder",
    "video-extract-audio", "video-mute", "video-frame-grabber",
  ]){
    assert.equal(typeof registrations[id], "function", `${id} should be registered`);
  }
});

test("parses timed SRT captions and rejects malformed subtitle files", () => {
  const cues = video.parseSrt("1\n00:00:01,250 --> 00:00:02,500\nHello <i>there</i>!\n");
  assert.deepEqual(JSON.parse(JSON.stringify(cues)), [{start:1.25, end:2.5, text:"Hello there!"}]);
  assert.throws(() => video.parseSrt("not an SRT file"), /No valid SRT/);
  assert.throws(() => video.parseSrt("1\n00:00:03,000 --> 00:00:02,000\nBad cue"), /valid time range/);
  assert.throws(() => video.parseSrt("1\n00:99:03,000 --> 00:99:04,000\nBad time"), /Invalid subtitle time/);
});

test("quantizes colors to the GIF 3-3-2 palette", () => {
  const pixels = video.quantizeFrame(new Uint8Array([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255]));
  assert.deepEqual([...pixels], [224, 28, 3]);
});

test("encodes a valid looping GIF with the expected logical dimensions", async () => {
  const gif = video.encodeGif(2, 1, [new Uint8Array([224, 28]), new Uint8Array([3, 224])]);
  assert.equal(gif.type, "image/gif");
  const bytes = new Uint8Array(await gif.arrayBuffer());
  assert.equal(String.fromCharCode(...bytes.slice(0, 6)), "GIF89a");
  assert.equal(bytes[6], 2);
  assert.equal(bytes[8], 1);
  assert.equal(String.fromCharCode(...bytes.slice(-1)), ";");
  assert.equal([...bytes].filter(value => value === 0x2c).length, 2);
});

test("rejects GIF frames whose pixel count does not match the dimensions", () => {
  assert.throws(() => video.encodeGif(2, 2, [new Uint8Array([0, 1])]), /dimensions do not match/);
});
