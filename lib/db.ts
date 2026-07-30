import fs from "node:fs";
import path from "node:path";
import { createClient, type Client } from "@libsql/client";

declare global {
  // eslint-disable-next-line no-var
  var libsqlClient: Client | undefined;
  // eslint-disable-next-line no-var
  var libsqlSchemaReady: Promise<void> | undefined;
}

const schema = `
  CREATE TABLE IF NOT EXISTS characters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    hanzi TEXT NOT NULL UNIQUE,
    pinyin TEXT NOT NULL DEFAULT '',
    source_text TEXT NOT NULL DEFAULT '',
    mastery TEXT NOT NULL DEFAULT 'new'
      CHECK (mastery IN ('new', 'learning', 'mastered', 'review')),
    review_count INTEGER NOT NULL DEFAULT 0 CHECK (review_count >= 0),
    next_review_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE INDEX IF NOT EXISTS idx_characters_next_review
    ON characters(next_review_at);
  CREATE INDEX IF NOT EXISTS idx_characters_mastery
    ON characters(mastery);
  CREATE INDEX IF NOT EXISTS idx_characters_source_text
    ON characters(source_text);

  CREATE TABLE IF NOT EXISTS review_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    character_id INTEGER NOT NULL,
    result TEXT NOT NULL CHECK (result IN ('again', 'know')),
    reviewed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_review_logs_character_reviewed
    ON review_logs(character_id, reviewed_at);

  CREATE TABLE IF NOT EXISTS textbook_characters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    character_id INTEGER NOT NULL,
    curriculum TEXT NOT NULL,
    grade INTEGER NOT NULL CHECK (grade BETWEEN 1 AND 6),
    semester TEXT NOT NULL CHECK (semester IN ('上册', '下册')),
    position INTEGER NOT NULL CHECK (position > 0),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE,
    UNIQUE (curriculum, grade, semester, character_id)
  );

  CREATE INDEX IF NOT EXISTS idx_textbook_volume
    ON textbook_characters(curriculum, grade, semester, position);

  CREATE TABLE IF NOT EXISTS pinyin_learning_records (
    item_key TEXT PRIMARY KEY,
    mastery TEXT NOT NULL DEFAULT 'new'
      CHECK (mastery IN ('new', 'learning', 'mastered', 'review')),
    practice_count INTEGER NOT NULL DEFAULT 0,
    correct_count INTEGER NOT NULL DEFAULT 0,
    review_count INTEGER NOT NULL DEFAULT 0,
    next_review_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS pinyin_mistakes (
    item_key TEXT PRIMARY KEY,
    error_count INTEGER NOT NULL DEFAULT 0,
    last_activity TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TRIGGER IF NOT EXISTS trg_characters_updated_at
  AFTER UPDATE ON characters
  FOR EACH ROW
  WHEN NEW.updated_at = OLD.updated_at
  BEGIN
    UPDATE characters SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
  END;
`;

function createDatabaseClient() {
  const remoteUrl = process.env.TURSO_DATABASE_URL?.trim();
  const remoteToken = process.env.TURSO_AUTH_TOKEN?.trim();

  if (remoteUrl) {
    return createClient({
      url: remoteUrl,
      authToken: remoteToken,
      intMode: "number",
    });
  }

  if (process.env.VERCEL === "1") {
    throw new Error(
      "TURSO_DATABASE_URL is required on Vercel. Connect a Turso database to this project.",
    );
  }

  const configuredPath = process.env.SQLITE_PATH?.trim() || "data/kidlearn.sqlite";
  const filename = path.isAbsolute(configuredPath)
    ? configuredPath
    : path.join(process.cwd(), configuredPath);
  fs.mkdirSync(path.dirname(filename), { recursive: true });
  return createClient({
    url: `file:${filename}`,
    intMode: "number",
    timeout: 5000,
  });
}

export function getDb() {
  if (!global.libsqlClient) {
    global.libsqlClient = createDatabaseClient();
  }
  return global.libsqlClient;
}

export async function ensureDatabase() {
  if (!global.libsqlSchemaReady) {
    const client = getDb();
    global.libsqlSchemaReady = client.executeMultiple(schema).catch((error) => {
      global.libsqlSchemaReady = undefined;
      throw error;
    });
  }
  await global.libsqlSchemaReady;
}

export function sqliteDateToIso(value: string) {
  if (value.includes("T")) return new Date(value).toISOString();
  return new Date(`${value.replace(" ", "T")}Z`).toISOString();
}
