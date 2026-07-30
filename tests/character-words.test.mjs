import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { volumes } from "../scripts/primary-characters-data.mjs";

const wordMap = JSON.parse(
  await readFile(new URL("../public/character-words.json", import.meta.url), "utf8"),
);
const primaryCharacters = Array.from(
  new Set(volumes.flatMap((volume) => [...volume.characters])),
);

test("provides three word examples for every primary-school character", () => {
  for (const character of primaryCharacters) {
    assert.equal(wordMap[character]?.length, 3, `${character} should have 3 words`);
    assert.ok(
      wordMap[character].every((word) => word.includes(character)),
      `${character} should appear in every example`,
    );
  }
});

test("includes useful words for characters added outside the textbook list", () => {
  assert.deepEqual(wordMap["轿"], ["轿子", "轿车", "轿夫"]);
});
