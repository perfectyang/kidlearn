import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const snapshotPath = path.resolve(
  process.argv[2] || "/tmp/kidlearn-mysql-export.json",
);
const configuredPath = process.env.SQLITE_PATH?.trim() || "data/kidlearn.sqlite";
const databasePath = path.resolve(process.cwd(), configuredPath);

if (!fs.existsSync(snapshotPath)) {
  throw new Error(`Migration snapshot not found: ${snapshotPath}`);
}

fs.mkdirSync(path.dirname(databasePath), { recursive: true });
const snapshot = JSON.parse(fs.readFileSync(snapshotPath, "utf8"));
const database = new Database(databasePath);
database.pragma("foreign_keys = ON");
database.pragma("journal_mode = WAL");
database.exec(
  fs.readFileSync(path.join(process.cwd(), "database/schema.sql"), "utf8"),
);

function sqliteDate(value) {
  if (!value) return null;
  return new Date(value).toISOString().slice(0, 19).replace("T", " ");
}

const existing = database
  .prepare("SELECT COUNT(*) AS total FROM characters")
  .get();
if (existing.total > 0) {
  database.close();
  throw new Error(
    `SQLite already contains ${existing.total} characters; migration stopped to avoid overwriting data.`,
  );
}

const insertCharacter = database.prepare(
  `INSERT INTO characters
     (id, hanzi, pinyin, source_text, mastery, review_count,
      next_review_at, created_at, updated_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
);
const insertReview = database.prepare(
  `INSERT INTO review_logs
     (id, character_id, result, reviewed_at)
   VALUES (?, ?, ?, ?)`,
);
const insertTextbookCharacter = database.prepare(
  `INSERT INTO textbook_characters
     (id, character_id, curriculum, grade, semester, position, created_at)
   VALUES (?, ?, ?, ?, ?, ?, ?)`,
);

const migrate = database.transaction(() => {
  for (const row of snapshot.characters) {
    insertCharacter.run(
      row.id,
      row.hanzi,
      row.pinyin,
      row.source_text,
      row.mastery,
      row.review_count,
      sqliteDate(row.next_review_at),
      sqliteDate(row.created_at),
      sqliteDate(row.updated_at),
    );
  }
  for (const row of snapshot.review_logs) {
    insertReview.run(
      row.id,
      row.character_id,
      row.result,
      sqliteDate(row.reviewed_at),
    );
  }
  for (const row of snapshot.textbook_characters) {
    insertTextbookCharacter.run(
      row.id,
      row.character_id,
      row.curriculum,
      row.grade,
      row.semester,
      row.position,
      sqliteDate(row.created_at),
    );
  }
});

try {
  migrate();
  const counts = {};
  for (const table of [
    "characters",
    "review_logs",
    "textbook_characters",
  ]) {
    counts[table] = database
      .prepare(`SELECT COUNT(*) AS total FROM ${table}`)
      .get().total;
  }
  console.log(JSON.stringify({ databasePath, counts }, null, 2));
} finally {
  database.close();
}
