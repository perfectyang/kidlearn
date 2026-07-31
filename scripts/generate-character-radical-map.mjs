import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import Database from "better-sqlite3";

const sourcePath = path.resolve(
  process.argv[2] || "/tmp/kidlearn-Unihan_IRGSources.txt",
);
const outputPath = path.resolve(
  process.cwd(),
  "lib/character-radical-numbers.generated.json",
);
const supportedNumbers = new Set([
  9, 15, 18, 19, 29, 30, 32, 37, 38, 40, 42, 46, 50, 53, 60, 61, 64,
  66, 70, 72, 74, 75, 76, 85, 86, 94, 96, 102, 108, 109, 112, 113,
  115, 116, 118, 119, 120, 128, 130, 140, 142, 145, 149, 154, 156,
  157, 159, 162, 163, 167, 169, 170, 173, 181, 182, 184, 187, 195,
  196,
]);
const databasePath = path.resolve(
  process.cwd(),
  process.env.SQLITE_PATH?.trim() || "data/kidlearn.sqlite",
);
const database = new Database(databasePath, { readonly: true });
const includedCharacters = new Set(
  database.prepare("SELECT hanzi FROM characters").all().map((row) => row.hanzi),
);
database.close();

const mapping = {};
const source = await readFile(sourcePath, "utf8");
for (const line of source.split("\n")) {
  if (!line.includes("\tkRSUnicode\t")) continue;
  const match = line.match(/^U\+([0-9A-F]+)\tkRSUnicode\t(.+)$/);
  if (!match) continue;
  const radicalMatch = match[2].match(/^(\d+)/);
  if (!radicalMatch) continue;
  const radicalNumber = Number(radicalMatch[1]);
  if (!supportedNumbers.has(radicalNumber)) continue;
  const character = String.fromCodePoint(Number.parseInt(match[1], 16));
  if (includedCharacters.has(character)) mapping[character] = radicalNumber;
}

await writeFile(
  outputPath,
  `${JSON.stringify(mapping, null, 0)}\n`,
);
console.log(`Generated ${Object.keys(mapping).length} character radical mappings.`);
