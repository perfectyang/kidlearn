import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { pinyin } from "pinyin-pro";
import { curriculum, volumes } from "./primary-characters-data.mjs";

const configuredPath = process.env.SQLITE_PATH?.trim() || "data/kidlearn.sqlite";
const databasePath = path.resolve(process.cwd(), configuredPath);
const pronunciationOverrides = JSON.parse(
  fs.readFileSync(
    path.join(
      process.cwd(),
      "data",
      "primary-character-pronunciation-overrides.json",
    ),
    "utf8",
  ),
);
fs.mkdirSync(path.dirname(databasePath), { recursive: true });

const database = new Database(databasePath);
database.pragma("foreign_keys = ON");
database.pragma("journal_mode = WAL");
database.exec(
  fs.readFileSync(path.join(process.cwd(), "database/schema.sql"), "utf8"),
);

function pronunciation(hanzi) {
  return pronunciationOverrides[hanzi]
    ?? pinyin(hanzi, { toneType: "symbol", type: "array" }).join(" ");
}

const insertCharacter = database.prepare(
  `INSERT INTO characters (hanzi, pinyin, source_text)
   VALUES (?, ?, ?)
   ON CONFLICT(hanzi) DO UPDATE SET
     pinyin = excluded.pinyin
   WHERE characters.pinyin <> excluded.pinyin`,
);
const findCharacter = database.prepare(
  "SELECT id FROM characters WHERE hanzi = ?",
);
const insertMapping = database.prepare(
  `INSERT INTO textbook_characters
     (character_id, curriculum, grade, semester, position)
   VALUES (?, ?, ?, ?, ?)
   ON CONFLICT(curriculum, grade, semester, character_id) DO UPDATE SET
     position = MIN(position, excluded.position)`,
);

const importVolumes = database.transaction(() => {
  let sourceEntries = 0;
  let volumeEntries = 0;
  const warnings = [];

  for (const volume of volumes) {
    const characters = Array.from(volume.characters);
    const uniqueCharacters = [...new Set(characters)];
    sourceEntries += characters.length;
    volumeEntries += uniqueCharacters.length;

    if (characters.length !== volume.declaredCount) {
      warnings.push(
        `${volume.grade}年级${volume.semester}：页面标注 ${volume.declaredCount}，实际 ${characters.length}`,
      );
    }

    const firstPosition = new Map();
    characters.forEach((hanzi, index) => {
      if (!firstPosition.has(hanzi)) firstPosition.set(hanzi, index + 1);
    });

    for (const hanzi of uniqueCharacters) {
      const sourceText = `${curriculum}·${volume.grade}年级${volume.semester}`;
      insertCharacter.run(hanzi, pronunciation(hanzi), sourceText);
      const row = findCharacter.get(hanzi);
      insertMapping.run(
        row.id,
        curriculum,
        volume.grade,
        volume.semester,
        firstPosition.get(hanzi),
      );
    }
  }

  return { sourceEntries, volumeEntries, warnings };
});

try {
  const imported = importVolumes();
  const characterCount = database
    .prepare("SELECT COUNT(*) AS total FROM characters")
    .get();
  const curriculumCount = database
    .prepare(
      `SELECT COUNT(DISTINCT character_id) AS uniqueCharacters,
              COUNT(*) AS volumeMappings
         FROM textbook_characters
        WHERE curriculum = ?`,
    )
    .get(curriculum);
  const byVolume = database
    .prepare(
      `SELECT grade, semester, COUNT(*) AS characters
         FROM textbook_characters
        WHERE curriculum = ?
        GROUP BY grade, semester
        ORDER BY grade,
          CASE semester WHEN '上册' THEN 0 ELSE 1 END`,
    )
    .all(curriculum);

  console.log(
    JSON.stringify(
      {
        databasePath,
        curriculum,
        sourceEntries: imported.sourceEntries,
        uniqueCurriculumCharacters: Number(curriculumCount.uniqueCharacters),
        volumeMappings: Number(curriculumCount.volumeMappings),
        databaseCharacters: Number(characterCount.total),
        byVolume: byVolume.map((row) => ({
          grade: row.grade,
          semester: row.semester,
          characters: Number(row.characters),
        })),
        warnings: imported.warnings,
      },
      null,
      2,
    ),
  );
} finally {
  database.close();
}
