import fs from "node:fs";
import path from "node:path";
import { createClient } from "@libsql/client";
import Database from "better-sqlite3";

const remoteUrl = process.env.TURSO_DATABASE_URL?.trim();
const remoteToken = process.env.TURSO_AUTH_TOKEN?.trim();

if (!remoteUrl || !remoteToken) {
  throw new Error(
    "Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN before seeding Turso.",
  );
}

const configuredPath = process.env.SQLITE_PATH?.trim() || "data/kidlearn.sqlite";
const localPath = path.resolve(process.cwd(), configuredPath);
if (!fs.existsSync(localPath)) {
  throw new Error(`Local SQLite database not found: ${localPath}`);
}

const remote = createClient({
  url: remoteUrl,
  authToken: remoteToken,
  intMode: "number",
});
const local = new Database(localPath, { readonly: true });

const schema = fs
  .readFileSync(path.join(process.cwd(), "database/schema.sql"), "utf8")
  .replace(/^PRAGMA .+;$/gm, "");

function sqliteValue(value) {
  if (value === null || value === undefined) return null;
  return value;
}

async function executeInChunks(statements, size = 100) {
  for (let start = 0; start < statements.length; start += size) {
    await remote.batch(statements.slice(start, start + size), "write");
  }
}

try {
  await remote.executeMultiple(schema);
  const existing = await remote.execute(
    "SELECT COUNT(*) AS total FROM characters",
  );
  const existingCount = Number(existing.rows[0]?.total ?? 0);
  if (existingCount > 0) {
    throw new Error(
      `Turso already contains ${existingCount} characters; seeding stopped to avoid overwriting online data.`,
    );
  }

  const characters = local
    .prepare("SELECT * FROM characters ORDER BY id")
    .all();
  const reviewLogs = local
    .prepare("SELECT * FROM review_logs ORDER BY id")
    .all();
  const textbookCharacters = local
    .prepare("SELECT * FROM textbook_characters ORDER BY id")
    .all();

  await executeInChunks(
    characters.map((row) => ({
      sql: `INSERT INTO characters
              (id, hanzi, pinyin, source_text, mastery, review_count,
               next_review_at, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        row.id,
        row.hanzi,
        row.pinyin,
        row.source_text,
        row.mastery,
        row.review_count,
        row.next_review_at,
        row.created_at,
        row.updated_at,
      ].map(sqliteValue),
    })),
  );
  await executeInChunks(
    textbookCharacters.map((row) => ({
      sql: `INSERT INTO textbook_characters
              (id, character_id, curriculum, grade, semester, position, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [
        row.id,
        row.character_id,
        row.curriculum,
        row.grade,
        row.semester,
        row.position,
        row.created_at,
      ].map(sqliteValue),
    })),
  );
  await executeInChunks(
    reviewLogs.map((row) => ({
      sql: `INSERT INTO review_logs
              (id, character_id, result, reviewed_at)
            VALUES (?, ?, ?, ?)`,
      args: [
        row.id,
        row.character_id,
        row.result,
        row.reviewed_at,
      ].map(sqliteValue),
    })),
  );

  const counts = {};
  for (const table of [
    "characters",
    "review_logs",
    "textbook_characters",
  ]) {
    const result = await remote.execute(`SELECT COUNT(*) AS total FROM ${table}`);
    counts[table] = Number(result.rows[0]?.total ?? 0);
  }
  console.log(JSON.stringify({ remoteUrl, counts }, null, 2));
} finally {
  local.close();
  remote.close();
}
