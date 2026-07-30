import test from "node:test";
import assert from "node:assert/strict";
import { scorePinyinLetterOrder } from "../lib/pinyin-handwriting-order.ts";

const twoLetterLayout = [
  { center: 40, width: 42 },
  { center: 96, width: 48 },
];

test("accepts multi-letter pinyin written one letter after another", () => {
  const score = scorePinyinLetterOrder([1, 2], [40, 84, 106], twoLetterLayout);
  assert.ok(score > 0.9);
});

test("rejects multi-letter pinyin whose letters are written in reverse order", () => {
  const score = scorePinyinLetterOrder([1, 2], [96, 34, 46], twoLetterLayout);
  assert.ok(score < 0.58);
});

test("requires the expected number of strokes before letter order can pass", () => {
  const score = scorePinyinLetterOrder([1, 2], [40, 96], twoLetterLayout);
  assert.ok(score < 0.58);
});
