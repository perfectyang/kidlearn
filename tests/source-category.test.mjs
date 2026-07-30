import assert from "node:assert/strict";
import test from "node:test";
import {
  MAX_SOURCE_CATEGORY_LENGTH,
  normalizeSourceCategory,
  sourceCategoryLabel,
} from "../lib/source-category.ts";

test("normalizes category whitespace and line breaks", () => {
  assert.equal(
    normalizeSourceCategory("  绘本\n  阅读\t "),
    "绘本 阅读",
  );
});

test("limits category names to the supported length", () => {
  assert.equal(
    normalizeSourceCategory("类".repeat(80)).length,
    MAX_SOURCE_CATEGORY_LENGTH,
  );
});

test("uses 未分类 as the display label for an empty category", () => {
  assert.equal(sourceCategoryLabel(""), "未分类");
});
