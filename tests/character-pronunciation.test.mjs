import assert from "node:assert/strict";
import test from "node:test";
import {
  characterPronunciationOptions,
  pronunciationChoicesForText,
} from "../lib/pronunciation-choices.ts";
import { pinyinReadingAudioKey } from "../lib/pinyin.ts";

test("uses sentence context as the recommended polyphonic reading", () => {
  const choices = pronunciationChoicesForText("银行行走");
  const firstOccurrence = choices.find((choice) => choice.character === "行");

  assert.equal(firstOccurrence?.recommended, "háng");
  assert.ok(firstOccurrence?.options.includes("xíng"));
});

test("lists the valid readings for a polyphonic character", () => {
  const options = characterPronunciationOptions("乐");
  assert.ok(options.includes("lè"));
  assert.ok(options.includes("yuè"));
});

test("maps unmarked stored pinyin to neutral tone audio", () => {
  assert.equal(pinyinReadingAudioKey("de"), "de5");
  assert.equal(pinyinReadingAudioKey("pān"), "pan1");
  assert.equal(pinyinReadingAudioKey("jù"), "jv4");
});
