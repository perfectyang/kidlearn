import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { volumes } from "./primary-characters-data.mjs";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const inputPath = process.argv[2];
const frequencyPath = process.argv[3];
if (!inputPath) {
  throw new Error(
    "Usage: node scripts/generate-character-words.mjs <cedict_ts.u8> [jieba-dict.txt]",
  );
}

const primaryCharacters = Array.from(
  new Set(volumes.flatMap((volume) => [...volume.characters])),
);
const primaryRank = new Map(primaryCharacters.map((character, index) => [
  character,
  index,
]));
const primarySet = new Set(primaryCharacters);
const excludedDefinition = [
  "surname ",
  "variant of ",
  "old variant",
  "archaic variant",
  "abbr. for",
  "see ",
  "used in ",
  "Japanese",
  "Korean",
  "county",
  "district",
  "city in",
  "province",
  "dynasty",
  "emperor",
];
const curatedWords = {
  叼: ["叼走", "叼来", "叼着"],
  岷: ["岷江", "岷山", "岷县"],
  艄: ["艄公", "船艄", "掌艄"],
  潺: ["潺潺", "流水潺潺", "潺潺流水"],
  猬: ["刺猬", "猬集", "猬缩"],
};

function scoreWord(word, definitions) {
  const letters = [...word];
  const outsidePrimary = letters.filter((letter) => !primarySet.has(letter)).length;
  const averageRank =
    letters.reduce(
      (total, letter) => total + (primaryRank.get(letter) ?? primaryCharacters.length * 2),
      0,
    ) / letters.length;
  const properNamePenalty = definitions.some((definition) =>
    excludedDefinition.some((marker) => definition.includes(marker))
  ) ? 100000 : 0;
  return (
    properNamePenalty +
    outsidePrimary * 8000 +
    Math.abs(letters.length - 2) * 1500 +
    averageRank
  );
}

const wordFrequency = new Map();
const targetCharacters = new Set(primaryCharacters);
const jiebaWords = [];
if (frequencyPath) {
  const frequencyContent = await readFile(frequencyPath, "utf8");
  for (const line of frequencyContent.split(/\r?\n/)) {
    const [word, frequencyText, partOfSpeech = ""] = line.trim().split(/\s+/);
    const letters = [...(word ?? "")];
    if (
      letters.length < 2 ||
      letters.length > 6 ||
      !letters.every((letter) => /[\u3400-\u4dbf\u4e00-\u9fff]/u.test(letter))
    ) {
      continue;
    }
    if (/^(nr|ns|nt|nz)$/u.test(partOfSpeech)) continue;
    const frequency = Number(frequencyText) || 1;
    wordFrequency.set(word, frequency);
    jiebaWords.push(word);
    letters.forEach((letter) => targetCharacters.add(letter));
  }
}

const candidates = new Map([...targetCharacters].map((character) => [character, []]));
for (const word of jiebaWords) {
  const frequency = wordFrequency.get(word) ?? 1;
  const score =
    -Math.log10(frequency + 1) * 10000 +
    Math.abs([...word].length - 2) * 900;
  for (const character of new Set([...word])) {
    candidates.get(character)?.push({ word, score });
  }
}

const input = await readFile(inputPath);
const content = (inputPath.endsWith(".gz") ? gunzipSync(input) : input).toString("utf8");
for (const line of content.split(/\r?\n/)) {
  if (!line || line.startsWith("#")) continue;
  const match = line.match(/^\S+\s+(\S+)\s+\[[^\]]+\]\s+\/(.+)\/$/);
  if (!match) continue;
  const word = match[1];
  const letters = [...word];
  if (letters.length < 2 || letters.length > 6) continue;
  if (!letters.every((letter) => /[\u3400-\u4dbf\u4e00-\u9fff]/u.test(letter))) {
    continue;
  }
  const definitions = match[2].split("/").map((item) => item.toLowerCase());
  for (const character of new Set(letters)) {
    if (!candidates.has(character)) continue;
    candidates.get(character).push({
      word,
      score:
        (wordFrequency.has(word) ? -Math.log10(wordFrequency.get(word) + 1) * 10000 : 50000) +
        scoreWord(word, definitions),
    });
  }
}

const result = {};
for (const character of targetCharacters) {
  const seen = new Set();
  const words = candidates
    .get(character)
    .sort((left, right) => left.score - right.score || left.word.localeCompare(right.word, "zh-CN"))
    .filter(({ word }) => {
      if (seen.has(word)) return false;
      seen.add(word);
      return true;
    })
    .slice(0, 3)
    .map(({ word }) => word);
  if (words.length) result[character] = words;
}
for (const [character, words] of Object.entries(curatedWords)) {
  result[character] = words;
}

await writeFile(
  path.join(projectRoot, "public", "character-words.json"),
  `${JSON.stringify(result)}\n`,
  "utf8",
);

const complete = Object.values(result).filter((words) => words.length === 3).length;
console.log(
  `Generated words for ${Object.keys(result).length}/${targetCharacters.size} characters; ${complete} have three words.`,
);
