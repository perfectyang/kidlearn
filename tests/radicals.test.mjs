import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  RADICALS,
  RADICAL_STAGES,
  radicalForCharacter,
} from "../lib/radicals.ts";
import {
  gradeCharacterWriting,
  validateCharacterStroke,
} from "../lib/character-handwriting.ts";

test("provides exactly 60 unique primary-school radicals", () => {
  assert.equal(RADICALS.length, 60);
  assert.equal(new Set(RADICALS.map((item) => item.id)).size, 60);
  assert.equal(new Set(RADICALS.map((item) => item.symbol)).size, 60);
  assert.deepEqual(
    RADICAL_STAGES.map((stage) =>
      RADICALS.filter((item) => item.stage === stage).length
    ),
    [30, 25, 5],
  );
  RADICALS.forEach((item) => {
    assert.equal(item.examples.length, 3);
    assert.ok(item.name);
    assert.ok(item.pinyin);
    assert.ok(item.meaning);
  });
});

test("links known characters to their teaching radical variant", () => {
  assert.equal(radicalForCharacter("湖")?.id, "water");
  assert.equal(radicalForCharacter("想")?.id, "heart-bottom");
  assert.equal(radicalForCharacter("跑")?.id, "foot");
  assert.equal(radicalForCharacter("都")?.id, "ear-mound-city");
});

test("uses the teaching forms for 提土旁 and 竹字头", async () => {
  const earth = RADICALS.find((item) => item.id === "earth");
  const bamboo = RADICALS.find((item) => item.id === "bamboo");
  assert.equal(earth?.symbol, "⼟");
  assert.equal(earth?.position, "左侧");
  assert.equal(bamboo?.symbol, "⺮");

  const earthData = JSON.parse(
    await readFile(
      new URL("../public/hanzi-data/⼟.json", import.meta.url),
      "utf8",
    ),
  );
  assert.equal(earthData.strokes.length, 3);
  const finalMedian = earthData.medians[2];
  assert.ok(
    finalMedian.at(-1)[0] > finalMedian[0][0] &&
      finalMedian.at(-1)[1] > finalMedian[0][1],
    "提土旁的末笔应向右上提",
  );
});

test("every radical has usable stroke data and accepts its standard medians", async () => {
  for (const item of RADICALS) {
    const data = JSON.parse(
      await readFile(
        new URL(`../public/hanzi-data/${item.symbol}.json`, import.meta.url),
        "utf8",
      ),
    );
    const writtenStrokes = data.medians.map((median, strokeNum) => ({
      path: "",
      points: median.map(([x, y]) => ({ x, y })),
      strokeNum,
    }));
    assert.equal(
      gradeCharacterWriting(data, writtenStrokes).status,
      "correct",
      `${item.symbol} should accept its standard stroke data`,
    );
  }
});

test("a later radical stroke cannot be accepted as the first stroke", async () => {
  const data = JSON.parse(
    await readFile(
      new URL("../public/hanzi-data/扌.json", import.meta.url),
      "utf8",
    ),
  );
  const wrongFirstStroke = {
    path: "",
    points: data.medians[1].map(([x, y]) => ({ x, y })),
    strokeNum: 0,
  };
  for (let attempt = 0; attempt < 20; attempt += 1) {
    assert.equal(
      validateCharacterStroke(data, wrongFirstStroke, 0).accepted,
      false,
    );
  }
});
