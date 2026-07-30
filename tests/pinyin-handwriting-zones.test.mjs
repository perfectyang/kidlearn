import test from "node:test";
import assert from "node:assert/strict";
import { checkPinyinVerticalZones } from "../lib/pinyin-handwriting-zones.ts";

test("accepts b-shaped writing that reaches the upper grid only", () => {
  const result = checkPinyinVerticalZones(
    { top: 24, bottom: 100 },
    { top: 28, bottom: 101 },
    150,
  );
  assert.equal(result.valid, true);
});

test("rejects p-shaped writing when the expected letter is b", () => {
  const result = checkPinyinVerticalZones(
    { top: 24, bottom: 100 },
    { top: 50, bottom: 122 },
    150,
  );
  assert.equal(result.valid, false);
  assert.equal(result.issue, "missing-upper");
});

test("rejects b-shaped writing when the expected letter is p", () => {
  const result = checkPinyinVerticalZones(
    { top: 50, bottom: 122 },
    { top: 24, bottom: 100 },
    150,
  );
  assert.equal(result.valid, false);
  assert.equal(result.issue, "unexpected-upper");
});
