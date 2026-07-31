import { NextRequest, NextResponse } from "next/server";
import { ensureDatabase, getDb, sqliteDateToIso } from "@/lib/db";
import { extractUniqueCharacters } from "@/lib/characters";
import {
  characterPronunciation,
  charactersMatchingCorrectedPronunciation,
} from "@/lib/character-pronunciation";
import { characterPronunciationOptions } from "@/lib/pronunciation-choices";
import { normalizeSourceCategory } from "@/lib/source-category";

type CharacterRow = {
  id: number;
  character: string;
  pinyin: string;
  source_text: string;
  mastery: "new" | "learning" | "mastered" | "review";
  review_count: number;
  next_review_at: string;
  created_at: string;
};

type StatsRow = {
  total: number;
  mastered: number;
  due: number;
};

type CategoryRow = {
  source_text: string;
  character_count: number;
};

function toCharacter(row: CharacterRow) {
  return {
    id: row.id,
    character: row.character,
    pinyin: characterPronunciation(row.character, row.pinyin),
    sourceText: row.source_text,
    mastery: row.mastery,
    reviewCount: row.review_count,
    nextReviewAt: sqliteDateToIso(row.next_review_at),
    createdAt: sqliteDateToIso(row.created_at),
  };
}

export async function GET(request: NextRequest) {
  try {
    await ensureDatabase();
    const db = getDb();
    const mode = request.nextUrl.searchParams.get("mode");
    const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
    const values: string[] = [];
    const filters: string[] = [];

    if (mode === "review") {
      filters.push("datetime(next_review_at) <= datetime('now')");
    }
    if (query) {
      const correctedCharacters =
        charactersMatchingCorrectedPronunciation(query);
      const correctedFilter = correctedCharacters.length
        ? ` OR hanzi IN (${correctedCharacters.map(() => "?").join(", ")})`
        : "";
      filters.push(
        `(hanzi LIKE ? OR pinyin LIKE ? OR source_text LIKE ?${correctedFilter})`,
      );
      const search = `%${query}%`;
      values.push(search, search, search, ...correctedCharacters);
    }

    const where = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
    const result = await db.execute({
      sql:
        `SELECT id, hanzi AS character, pinyin, source_text, mastery, review_count,
                next_review_at, created_at
         FROM characters
         ${where}
         ORDER BY
           CASE mastery
             WHEN 'review' THEN 0
             WHEN 'new' THEN 1
             WHEN 'learning' THEN 2
             ELSE 3
           END,
           datetime(next_review_at) ASC,
           datetime(created_at) DESC
         LIMIT 3000`,
      args: values,
    });
    const rows = result.rows as unknown as CharacterRow[];

    const statsResult = await db.execute(
        `SELECT
           COUNT(*) AS total,
           COALESCE(SUM(CASE WHEN mastery = 'mastered' THEN 1 ELSE 0 END), 0) AS mastered,
           COALESCE(SUM(CASE WHEN datetime(next_review_at) <= datetime('now') THEN 1 ELSE 0 END), 0) AS due
         FROM characters`,
    );
    const stats = statsResult.rows[0] as unknown as StatsRow;
    const categoriesResult = await db.execute(
      `SELECT source_text, COUNT(*) AS character_count
       FROM characters
       WHERE TRIM(source_text) <> ''
       GROUP BY source_text
       ORDER BY character_count DESC, source_text COLLATE NOCASE ASC`,
    );
    const categories = categoriesResult.rows as unknown as CategoryRow[];

    return NextResponse.json({
      characters: rows.map(toCharacter),
      categories: categories.map((category) => ({
        name: category.source_text,
        count: Number(category.character_count),
      })),
      stats: {
        total: Number(stats.total),
        mastered: Number(stats.mastered),
        due: Number(stats.due),
      },
    });
  } catch (error) {
    console.error("Failed to load characters", error);
    return NextResponse.json(
      { message: "暂时无法读取识字库，请检查 SQLite 数据库文件。" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureDatabase();
    const db = getDb();
    const body = (await request.json()) as {
      characters?: unknown;
      sourceText?: unknown;
      pronunciations?: unknown;
    };
    const requested = Array.isArray(body.characters)
      ? body.characters.filter((item): item is string => typeof item === "string")
      : [];
    const characters = extractUniqueCharacters(requested.join(""));
    const sourceText = normalizeSourceCategory(body.sourceText);
    const requestedPronunciations =
      body.pronunciations
      && typeof body.pronunciations === "object"
      && !Array.isArray(body.pronunciations)
        ? body.pronunciations as Record<string, unknown>
        : null;

    if (!characters.length) {
      return NextResponse.json(
        { message: "请至少选择一个汉字。" },
        { status: 400 },
      );
    }

    const limitedCharacters = characters.slice(0, 80);
    const readings = new Map<string, string>();
    for (const character of limitedCharacters) {
      const selectedReading = requestedPronunciations?.[character];
      if (requestedPronunciations && typeof selectedReading !== "string") {
        return NextResponse.json(
          { message: `请先确认“${character}”的读音。` },
          { status: 400 },
        );
      }
      if (typeof selectedReading === "string") {
        const allowedReadings = characterPronunciationOptions(character);
        if (!allowedReadings.includes(selectedReading)) {
          return NextResponse.json(
            { message: `“${character}”的读音无效，请重新选择。` },
            { status: 400 },
          );
        }
        readings.set(character, selectedReading);
      } else {
        readings.set(character, characterPronunciation(character));
      }
    }

    const results = await db.batch(
      limitedCharacters.map((character) => {
        const reading = readings.get(character) as string;
        return {
          sql: `INSERT OR IGNORE INTO characters
                  (hanzi, pinyin, source_text, mastery, next_review_at)
                VALUES (?, ?, ?, 'new', CURRENT_TIMESTAMP)`,
          args: [character, reading, sourceText],
        };
      }),
      "write",
    );
    const added = results.reduce((sum, result) => sum + result.rowsAffected, 0);

    return NextResponse.json({
      added,
      skipped: characters.length - added,
      sourceText,
    });
  } catch (error) {
    console.error("Failed to save characters", error);
    return NextResponse.json(
      { message: "保存失败，请稍后再试。" },
      { status: 500 },
    );
  }
}
