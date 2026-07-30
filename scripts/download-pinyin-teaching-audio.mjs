import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const output = path.join(process.cwd(), "public", "pinyin-teaching-audio");
const initials = [
  "b", "p", "m", "f", "d", "t", "n", "l", "g", "k", "h", "j", "q", "x",
  "zh", "ch", "sh", "r", "z", "c", "s", "y", "w",
];
const finals = [
  "a", "o", "e", "i", "u", "v", "ai", "ei", "ui", "ao", "ou", "iu", "ie",
  "ve", "er", "an", "en", "in", "un", "vn", "ang", "eng", "ing", "ong",
];
const wholeSyllables = [
  "zhi", "chi", "shi", "ri", "zi", "ci", "si", "yi", "wu", "yu", "ye",
  "yue", "yuan", "yin", "yun", "ying",
];

const filenames = new Set(initials.map((symbol) => `${symbol}.mp3`));
for (const symbol of finals) {
  if (symbol === "o") continue;
  filenames.add(`${symbol}.mp3`);
  if (symbol === "ong") continue;
  for (let tone = 2; tone <= 4; tone += 1) {
    filenames.add(`${symbol}${tone}.mp3`);
  }
}
for (const symbol of wholeSyllables) {
  filenames.add(`${symbol}.mp3`);
  for (let tone = 2; tone <= 4; tone += 1) {
    filenames.add(`${symbol}${tone}.mp3`);
  }
}

await mkdir(output, { recursive: true });
let downloaded = 0;
let cached = 0;
const missing = [];

for (const filename of filenames) {
  const destination = path.join(output, filename);
  try {
    const file = await stat(destination);
    if (file.size > 1000) {
      cached += 1;
      continue;
    }
  } catch {
    // Download the missing teaching recording.
  }

  const sourceUrl = filename === "ong.mp3"
    ? "https://123.5ikfc.com/pinyin/assets/voc/ong.mp3?20180823"
    : `https://www.qqxiuzi.cn/audio/pinyin/${filename}`;
  const response = await fetch(
    sourceUrl,
    { headers: { "User-Agent": "kidlearn-pinyin-audio-downloader" } },
  );
  if (!response.ok) {
    missing.push(`${filename} (${response.status})`);
    continue;
  }
  await writeFile(destination, Buffer.from(await response.arrayBuffer()));
  downloaded += 1;
}

if (missing.length) {
  throw new Error(`Missing teaching audio: ${missing.join(", ")}`);
}

console.log(
  `Pinyin teaching audio ready: ${filenames.size} files (${downloaded} downloaded, ${cached} cached).`,
);
