import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import opentype from "opentype.js";
import {
  BASIC_STROKES,
  BASIC_STROKE_STAGES,
  gradeBasicStroke,
} from "../lib/basic-strokes.ts";

test("provides 30 unique primary-school strokes in four learning stages", () => {
  assert.equal(BASIC_STROKES.length, 30);
  assert.equal(new Set(BASIC_STROKES.map((stroke) => stroke.id)).size, 30);
  assert.equal(new Set(BASIC_STROKES.map((stroke) => stroke.name)).size, 30);
  assert.equal(new Set(BASIC_STROKES.map((stroke) => stroke.glyph)).size, 30);
  assert.deepEqual(
    BASIC_STROKE_STAGES.map(
      (stage) => BASIC_STROKES.filter((stroke) => stroke.stage === stage).length,
    ),
    [6, 9, 9, 6],
  );
  BASIC_STROKES.forEach((stroke) => {
    assert.equal(stroke.examples.length, 3);
    assert.ok(stroke.points.length >= 4);
    assert.ok(stroke.instruction);
    assert.ok(stroke.feature);
    assert.match(stroke.glyph, /^[\u31c0-\u31e5]$/iu);
  });
});

test("accepts every standard stroke path", () => {
  BASIC_STROKES.forEach((stroke) => {
    const grade = gradeBasicStroke(stroke, stroke.points);
    assert.equal(grade.accepted, true, `${stroke.name} should accept its standard path`);
    assert.equal(grade.score, 100);
  });
});

test("the project-local textbook font contains every mapped stroke glyph", () => {
  const fontBuffer = readFileSync(
    new URL("../public/fonts/kidlearn-strokes.otf", import.meta.url),
  );
  const font = opentype.parse(
    fontBuffer.buffer.slice(
      fontBuffer.byteOffset,
      fontBuffer.byteOffset + fontBuffer.byteLength,
    ),
  );
  BASIC_STROKES.forEach((stroke) => {
    assert.notEqual(font.charToGlyphIndex(stroke.glyph), 0, `${stroke.name} must exist in the font`);
  });
});

test("rejects every stroke written backwards and does not score it", () => {
  BASIC_STROKES.forEach((stroke) => {
    const grade = gradeBasicStroke(stroke, [...stroke.points].reverse());
    assert.equal(grade.accepted, false, `${stroke.name} must reject backwards writing`);
    assert.equal(grade.score, null);
  });
});

test("rejects a compound stroke that stops before its hook", () => {
  const stroke = BASIC_STROKES.find((candidate) => candidate.id === "heng-zhe-wan-gou");
  assert.ok(stroke);
  const grade = gradeBasicStroke(stroke, stroke.points.slice(0, -2));
  assert.equal(grade.accepted, false);
  assert.equal(grade.score, null);
});
