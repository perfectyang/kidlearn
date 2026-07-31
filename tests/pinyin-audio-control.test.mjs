import assert from "node:assert/strict";
import test from "node:test";
import {
  numberedPinyinToMarked,
  pinyinAudioKeyToCosyVoiceControl,
  readingToAudioKey,
} from "../scripts/lib/pinyin-audio-control.mjs";

test("converts numbered pinyin to marked pinyin", () => {
  assert.equal(numberedPinyinToMarked("pan1"), "pān");
  assert.equal(numberedPinyinToMarked("shui3"), "shuǐ");
  assert.equal(numberedPinyinToMarked("lüe4"), "lüè");
  assert.equal(numberedPinyinToMarked("de5"), "de");
});

test("builds CosyVoice pronunciation controls from audio keys", () => {
  assert.equal(pinyinAudioKeyToCosyVoiceControl("pan1"), "[p][ān]");
  assert.equal(pinyinAudioKeyToCosyVoiceControl("chi1"), "[ch][ī]");
  assert.equal(pinyinAudioKeyToCosyVoiceControl("er2"), "[ér]");
  assert.equal(pinyinAudioKeyToCosyVoiceControl("de5"), "[d][e]");
  assert.equal(pinyinAudioKeyToCosyVoiceControl("jv4"), "[j][ù]");
});

test("keeps neutral tone distinct when resolving stored readings", () => {
  assert.equal(readingToAudioKey("pān"), "pan1");
  assert.equal(readingToAudioKey("de"), "de5");
  assert.equal(readingToAudioKey("xíng"), "xing2");
});
