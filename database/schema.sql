CREATE DATABASE IF NOT EXISTS kidlearn
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE kidlearn;

CREATE TABLE IF NOT EXISTS characters (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  hanzi VARCHAR(4) NOT NULL,
  pinyin VARCHAR(32) NOT NULL DEFAULT '',
  source_text VARCHAR(500) NOT NULL DEFAULT '',
  mastery ENUM('new', 'learning', 'mastered', 'review') NOT NULL DEFAULT 'new',
  review_count INT UNSIGNED NOT NULL DEFAULT 0,
  next_review_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_hanzi (hanzi),
  KEY idx_next_review (next_review_at),
  KEY idx_mastery (mastery)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS review_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  character_id BIGINT UNSIGNED NOT NULL,
  result ENUM('again', 'know') NOT NULL,
  reviewed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_character_reviewed (character_id, reviewed_at),
  CONSTRAINT fk_review_character
    FOREIGN KEY (character_id) REFERENCES characters(id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
