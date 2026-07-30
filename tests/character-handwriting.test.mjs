import test from "node:test";
import assert from "node:assert/strict";
import characterData from "../public/hanzi-data/字.json" with { type: "json" };
import { gradeCharacterWriting } from "../lib/character-handwriting.ts";

const asWrittenStrokes = (transform = (point) => point) =>
  characterData.medians.map((median, strokeNum) => ({
    path: "",
    points: median.map(([x, y]) => transform({ x, y })),
    strokeNum,
  }));

test("accepts a character whose strokes follow the standard medians", () => {
  const grade = gradeCharacterWriting(characterData, asWrittenStrokes());
  assert.equal(grade.status, "correct");
  assert.equal(grade.score, 100);
});

test("rejects correct stroke order when the whole character is misplaced", () => {
  const grade = gradeCharacterWriting(
    characterData,
    asWrittenStrokes(({ x, y }) => ({ x: x + 300, y: y - 260 })),
  );
  assert.equal(grade.status, "incorrect");
  assert.ok(grade.score < 45);
});

test("rejects strokes that are in order but severely incomplete", () => {
  const grade = gradeCharacterWriting(
    characterData,
    characterData.medians.map((median, strokeNum) => {
      const [startX, startY] = median[0];
      return {
        path: "",
        points: median.map(([x, y]) => ({
          x: startX + (x - startX) * 0.24,
          y: startY + (y - startY) * 0.24,
        })),
        strokeNum,
      };
    }),
  );
  assert.equal(grade.status, "incorrect");
  assert.match(grade.message, /没有写完整|需要调整/);
});
