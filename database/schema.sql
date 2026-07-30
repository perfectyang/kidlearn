PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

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
