import mysql from "mysql2/promise";
import { pinyin } from "pinyin-pro";
import { curriculum, volumes } from "./primary-characters-data.mjs";

const dbConfig = {
  host: process.env.MYSQL_HOST ?? "127.0.0.1",
  port: Number(process.env.MYSQL_PORT ?? 3306),
  user: process.env.MYSQL_USER ?? "root",
  password: process.env.MYSQL_PASSWORD ?? "",
  database: process.env.MYSQL_DATABASE ?? "kidlearn",
  charset: "utf8mb4",
};

const createMappingTableSql = `
  CREATE TABLE IF NOT EXISTS textbook_characters (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    character_id BIGINT UNSIGNED NOT NULL,
    curriculum VARCHAR(64) NOT NULL,
    grade TINYINT UNSIGNED NOT NULL,
    semester ENUM('上册', '下册') NOT NULL,
    position INT UNSIGNED NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_textbook_character (
      curriculum,
      grade,
      semester,
      character_id
    ),
    KEY idx_textbook_volume (curriculum, grade, semester, position),
    CONSTRAINT fk_textbook_character
      FOREIGN KEY (character_id) REFERENCES characters(id)
      ON DELETE CASCADE,
    CONSTRAINT chk_textbook_grade CHECK (grade BETWEEN 1 AND 6)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
`;

function pronunciation(hanzi) {
  return pinyin(hanzi, { toneType: "symbol", type: "array" }).join(" ");
}

const connection = await mysql.createConnection(dbConfig);

try {
  await connection.beginTransaction();
  await connection.query(createMappingTableSql);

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
      const [result] = await connection.execute(
        `INSERT INTO characters (hanzi, pinyin, source_text)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE
           id = LAST_INSERT_ID(id),
           pinyin = IF(pinyin = '', VALUES(pinyin), pinyin)`,
        [hanzi, pronunciation(hanzi), sourceText],
      );

      await connection.execute(
        `INSERT INTO textbook_characters
          (character_id, curriculum, grade, semester, position)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           position = LEAST(position, VALUES(position))`,
        [
          result.insertId,
          curriculum,
          volume.grade,
          volume.semester,
          firstPosition.get(hanzi),
        ],
      );
    }
  }

  await connection.commit();

  const [[characterCount]] = await connection.query(
    "SELECT COUNT(*) AS total FROM characters",
  );
  const [[curriculumCount]] = await connection.execute(
    `SELECT COUNT(DISTINCT character_id) AS uniqueCharacters,
            COUNT(*) AS volumeMappings
       FROM textbook_characters
      WHERE curriculum = ?`,
    [curriculum],
  );
  const [byVolume] = await connection.execute(
    `SELECT grade, semester, COUNT(*) AS characters
       FROM textbook_characters
      WHERE curriculum = ?
      GROUP BY grade, semester
      ORDER BY grade, FIELD(semester, '上册', '下册')`,
    [curriculum],
  );

  console.log(
    JSON.stringify(
      {
        curriculum,
        sourceEntries,
        uniqueCurriculumCharacters: Number(curriculumCount.uniqueCharacters),
        volumeMappings: Number(curriculumCount.volumeMappings),
        databaseCharacters: Number(characterCount.total),
        byVolume: byVolume.map((row) => ({
          grade: row.grade,
          semester: row.semester,
          characters: Number(row.characters),
        })),
        warnings,
      },
      null,
      2,
    ),
  );
} catch (error) {
  await connection.rollback();
  throw error;
} finally {
  await connection.end();
}
