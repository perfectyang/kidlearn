import assert from "node:assert/strict";
import test from "node:test";
import { checkPinyinStrokeGeometry } from "../lib/pinyin-stroke-geometry.ts";

const stroke = (...points) => ({ points });
const stem = (x = 25, top = 12, bottom = 76) =>
  stroke({ x, y: top }, { x: x + 1, y: 44 }, { x, y: bottom });
const curve = (left = 25, top = 38, right = 58, bottom = 75) =>
  stroke(
    { x: left, y: top },
    { x: right, y: top + 2 },
    { x: right + 4, y: bottom - 8 },
    { x: left, y: bottom },
  );
const dot = (x, y) => stroke({ x, y }, { x: x + 1, y: y + 2 });
const crossbar = stroke({ x: 15, y: 42 }, { x: 61, y: 43 });
const downRight = stroke({ x: 22, y: 34 }, { x: 55, y: 75 });
const downLeft = stroke({ x: 58, y: 34 }, { x: 22, y: 75 });
const gDescender = stroke(
  { x: 58, y: 38 },
  { x: 58, y: 72 },
  { x: 51, y: 91 },
  { x: 20, y: 96 },
);

const correctStrokes = {
  a: [curve(18), stem(57, 38, 76)],
  b: [stem(), curve()],
  d: [curve(18), stem(57, 10, 76)],
  f: [stem(31, 10, 79), crossbar],
  g: [curve(18), gDescender],
  h: [stem(), curve()],
  i: [stem(36, 34, 76), dot(36, 18)],
  j: [stem(36, 34, 96), dot(36, 18)],
  k: [
    stem(),
    stroke({ x: 57, y: 38 }, { x: 30, y: 56 }, { x: 61, y: 78 }),
  ],
  m: [stem(18, 36, 76), curve(18, 38, 45, 76), curve(44, 38, 70, 76)],
  n: [stem(), curve()],
  p: [stem(25, 36, 96), curve()],
  q: [curve(18), stem(57, 38, 96)],
  r: [stem(25, 36, 76), curve(25, 38, 49, 58)],
  t: [stem(36, 12, 78), crossbar],
  u: [curve(18), stem(57, 38, 76)],
  ü: [curve(18), stem(57, 38, 76), dot(31, 20), dot(49, 20)],
  w: [curve(14, 38, 43, 76), curve(42, 38, 70, 76)],
  x: [downRight, downLeft],
  y: [
    downRight,
    stroke({ x: 58, y: 34 }, { x: 36, y: 63 }, { x: 20, y: 96 }),
  ],
};

for (const [letter, strokes] of Object.entries(correctStrokes)) {
  test(`accepts the standard stroke order for ${letter}`, () => {
    const result = checkPinyinStrokeGeometry(
      [letter],
      [strokes.length],
      strokes,
    );
    assert.equal(result.valid, true);
  });

  test(`rejects reversed stroke order for ${letter}`, () => {
    const result = checkPinyinStrokeGeometry(
      [letter],
      [strokes.length],
      [...strokes].reverse(),
    );
    assert.equal(result.valid, false);
    assert.equal(result.wrongLetterIndex, 0);
  });
}

test("checks the internal stroke order of every letter in a compound pinyin", () => {
  const result = checkPinyinStrokeGeometry(
    ["z", "h", "i"],
    [1, 2, 2],
    [
      stroke({ x: 8, y: 40 }, { x: 18, y: 75 }),
      curve(),
      stem(),
      stem(82, 34, 76),
      dot(82, 18),
    ],
  );
  assert.equal(result.valid, false);
  assert.equal(result.wrongLetterIndex, 1);
});

test("accepts the correct g left hook in every compound final", () => {
  const finalLetters = {
    ang: ["a", "n", "g"],
    eng: ["e", "n", "g"],
    ing: ["i", "n", "g"],
    ong: ["o", "n", "g"],
  };
  const strokesByLetter = {
    a: correctStrokes.a,
    e: [curve()],
    i: correctStrokes.i,
    o: [curve()],
    n: correctStrokes.n,
    g: correctStrokes.g,
  };

  for (const letters of Object.values(finalLetters)) {
    const counts = letters.map((letter) => strokesByLetter[letter].length);
    const strokes = letters.flatMap((letter) => strokesByLetter[letter]);
    const result = checkPinyinStrokeGeometry(letters, counts, strokes);
    assert.equal(result.valid, true);
  }
});
