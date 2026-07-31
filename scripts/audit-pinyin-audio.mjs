import { createHash } from "node:crypto";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import Database from "better-sqlite3";
import { readingToAudioKey } from "./lib/pinyin-audio-control.mjs";

const projectRoot = process.cwd();
const audioRoot = path.join(projectRoot, "public", "pinyin-audio-hq");
const databasePath = path.resolve(
  projectRoot,
  process.env.SQLITE_PATH?.trim() || "data/kidlearn.sqlite",
);
const minimumBytes = 3_000;

const files = (await readdir(audioRoot))
  .filter((filename) => /^cmn-[a-zv]+[1-5]\.mp3$/.test(filename))
  .sort();
const fileKeys = new Set(
  files.map((filename) => filename.slice("cmn-".length, -".mp3".length)),
);
const issues = [];
const hashes = new Map();

function isDocumentedNeutralToneAlias(firstFilename, secondFilename) {
  const first = firstFilename.match(/^cmn-([a-zv]+)([1-5])\.mp3$/);
  const second = secondFilename.match(/^cmn-([a-zv]+)([1-5])\.mp3$/);
  return Boolean(
    first &&
      second &&
      first[1] === second[1] &&
      new Set([first[2], second[2]]).has("1") &&
      new Set([first[2], second[2]]).has("5"),
  );
}

for (const filename of files) {
  const filePath = path.join(audioRoot, filename);
  const file = await stat(filePath);
  if (file.size < minimumBytes) {
    issues.push(`${filename} 文件过小（${file.size} bytes）`);
  }
  const hash = createHash("sha256").update(await readFile(filePath)).digest("hex");
  const duplicate = hashes.get(hash);
  if (duplicate && !isDocumentedNeutralToneAlias(filename, duplicate)) {
    issues.push(`${filename} 与 ${duplicate} 的音频内容完全相同`);
  } else {
    hashes.set(hash, filename);
  }
}

const database = new Database(databasePath, { readonly: true });
const rows = database.prepare("SELECT hanzi, pinyin FROM characters").all();
database.close();

for (const row of rows) {
  const key = readingToAudioKey(row.pinyin);
  if (!key) {
    issues.push(`${row.hanzi} 缺少有效拼音（${row.pinyin}）`);
  } else if (!fileKeys.has(key)) {
    issues.push(`${row.hanzi} 的读音 ${row.pinyin} 缺少 cmn-${key}.mp3`);
  }
}

const summary = {
  characters: rows.length,
  audioFiles: files.length,
  uniqueAudioFiles: hashes.size,
  issues: issues.length,
};
console.log(JSON.stringify(summary, null, 2));

if (issues.length) {
  console.error(issues.slice(0, 100).join("\n"));
  if (issues.length > 100) console.error(`另有 ${issues.length - 100} 个问题未显示。`);
  process.exitCode = 1;
}
