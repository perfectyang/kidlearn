import test from "node:test";
import assert from "node:assert/strict";
import pronunciationOverrides from "../data/primary-character-pronunciation-overrides.json" with { type: "json" };

const pattern = /[\u3400-\u4dbf\u4e00-\u9fff]/gu;
const extract = (text) => Array.from(new Set(text.match(pattern) ?? []));
const normalizePinyin = (value) =>
  value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/u\u0308/g, "v")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[1-5]/g, "")
    .replace(/[^a-zv]/g, "");

test("extracts unique Chinese characters and ignores punctuation", () => {
  assert.deepEqual(extract("春天来了，春风很好！123"), ["春", "天", "来", "了", "风", "很", "好"]);
});

test("returns an empty list when no Chinese characters exist", () => {
  assert.deepEqual(extract("ABC 123"), []);
});

test("normalizes pinyin tone marks, tone numbers, and umlauts", () => {
  assert.equal(normalizePinyin("Chūn"), "chun");
  assert.equal(normalizePinyin("chun1"), "chun");
  assert.equal(normalizePinyin("lǜ"), "lv");
});

test("extracts every character from a multi-character search", () => {
  assert.deepEqual(extract("春天"), ["春", "天"]);
});

test("a hanzi query can be treated as an exact character set", () => {
  const queryCharacters = extract("轿");
  assert.equal(queryCharacters.includes("轿"), true);
  assert.equal(queryCharacters.includes("国"), false);
});

test("uses textbook-context pronunciations for common polyphonic characters", () => {
  assert.equal(pronunciationOverrides["了"], "le");
  assert.equal(pronunciationOverrides["兴"], "xìng");
  assert.equal(pronunciationOverrides["磨"], "mò");
  assert.equal(pronunciationOverrides["坊"], "fáng");
  assert.equal(pronunciationOverrides["咀"], "jǔ");
  assert.equal(pronunciationOverrides["嚼"], "jué");
  assert.equal(pronunciationOverrides["咳"], "ké");
});
