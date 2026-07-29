import { NextRequest, NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { pinyin } from "pinyin-pro";
import { db } from "@/lib/db";
import { extractUniqueCharacters } from "@/lib/characters";

type CharacterRow = RowDataPacket & {
  id: number;
  character: string;
  pinyin: string;
  source_text: string;
  mastery: "new" | "learning" | "mastered" | "review";
  review_count: number;
  next_review_at: Date;
  created_at: Date;
};

function toCharacter(row: CharacterRow) {
  return {
    id: row.id,
    character: row.character,
    pinyin: row.pinyin,
    sourceText: row.source_text,
    mastery: row.mastery,
    reviewCount: row.review_count,
    nextReviewAt: row.next_review_at.toISOString(),
    createdAt: row.created_at.toISOString(),
  };
}

export async function GET(request: NextRequest) {
  try {
    const mode = request.nextUrl.searchParams.get("mode");
    const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
    const values: unknown[] = [];
    const filters: string[] = [];

    if (mode === "review") {
      filters.push("next_review_at <= NOW()");
    }
    if (query) {
      filters.push("(hanzi LIKE ? OR pinyin LIKE ? OR source_text LIKE ?)");
      const search = `%${query}%`;
      values.push(search, search, search);
    }

    const where = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
    const [rows] = await db.query<CharacterRow[]>(
      `SELECT id, hanzi AS \`character\`, pinyin, source_text, mastery, review_count,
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
         next_review_at ASC,
         created_at DESC
       LIMIT 3000`,
      values,
    );

    const [statsRows] = await db.query<RowDataPacket[]>(
      `SELECT
         COUNT(*) AS total,
         SUM(mastery = 'mastered') AS mastered,
         SUM(next_review_at <= NOW()) AS due
       FROM characters`,
    );
    const stats = statsRows[0] ?? { total: 0, mastered: 0, due: 0 };

    return NextResponse.json({
      characters: rows.map(toCharacter),
      stats: {
        total: Number(stats.total ?? 0),
        mastered: Number(stats.mastered ?? 0),
        due: Number(stats.due ?? 0),
      },
    });
  } catch (error) {
    console.error("Failed to load characters", error);
    return NextResponse.json(
      { message: "暂时无法读取识字库，请检查 MySQL 连接。" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      characters?: unknown;
      sourceText?: unknown;
    };
    const requested = Array.isArray(body.characters)
      ? body.characters.filter((item): item is string => typeof item === "string")
      : [];
    const characters = extractUniqueCharacters(requested.join(""));
    const sourceText =
      typeof body.sourceText === "string" ? body.sourceText.slice(0, 500) : "";

    if (!characters.length) {
      return NextResponse.json(
        { message: "请至少选择一个汉字。" },
        { status: 400 },
      );
    }

    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();
      let added = 0;

      for (const character of characters.slice(0, 80)) {
        const reading = pinyin(character, { toneType: "symbol" });
        const [result] = await connection.execute<ResultSetHeader>(
          `INSERT IGNORE INTO characters
             (hanzi, pinyin, source_text, mastery, next_review_at)
           VALUES (?, ?, ?, 'new', NOW())`,
          [character, reading, sourceText],
        );
        added += result.affectedRows;
      }

      await connection.commit();
      return NextResponse.json({
        added,
        skipped: characters.length - added,
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error("Failed to save characters", error);
    return NextResponse.json(
      { message: "保存失败，请稍后再试。" },
      { status: 500 },
    );
  }
}
