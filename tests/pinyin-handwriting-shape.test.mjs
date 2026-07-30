import assert from "node:assert/strict";
import test from "node:test";
import { checkPinyinLetterShapes } from "../lib/pinyin-handwriting-shape.ts";

test("accepts only when every written pinyin letter matches", () => {
  const result = checkPinyinLetterShapes([
    { precision: 0.82, coverage: 0.79 },
    { precision: 0.74, coverage: 0.7 },
    { precision: 0.78, coverage: 0.75 },
  ]);
  assert.equal(result.valid, true);
  assert.equal(result.issue, null);
});

test("rejects a missing letter even when the other letters are correct", () => {
  const result = checkPinyinLetterShapes([
    { precision: 0.84, coverage: 0.81 },
    { precision: 0.8, coverage: 0.78 },
    { precision: 0, coverage: 0 },
  ]);
  assert.equal(result.valid, false);
  assert.equal(result.weakestLetterIndex, 2);
  assert.equal(result.issue, "missing");
});

test("rejects a completed but wrong letter shape", () => {
  const result = checkPinyinLetterShapes([
    { precision: 0.8, coverage: 0.76 },
    { precision: 0.31, coverage: 0.62 },
  ]);
  assert.equal(result.valid, false);
  assert.equal(result.weakestLetterIndex, 1);
  assert.equal(result.issue, "wrong-shape");
});
