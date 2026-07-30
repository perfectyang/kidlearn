import { NextRequest, NextResponse } from "next/server";
import { ensureDatabase, getDb, sqliteDateToIso } from "@/lib/db";
import { PINYIN_BY_ID } from "@/lib/pinyin";

type ProgressRow = {
  item_key: string;
  mastery: "new" | "learning" | "mastered" | "review";
  practice_count: number;
  correct_count: number;
  review_count: number;
  next_review_at: string;
};

export async function GET() {
  try {
    await ensureDatabase();
    const db = getDb();
    const progress = await db.execute(
      `SELECT item_key, mastery, practice_count, correct_count, review_count, next_review_at
       FROM pinyin_learning_records ORDER BY updated_at DESC`,
    );
    const mistakes = await db.execute(
      `SELECT item_key, error_count, last_activity
       FROM pinyin_mistakes WHERE error_count > 0 ORDER BY error_count DESC, updated_at DESC`,
    );
    return NextResponse.json({
      progress: (progress.rows as unknown as ProgressRow[]).map((row) => ({
        itemKey: row.item_key,
        mastery: row.mastery,
        practiceCount: Number(row.practice_count),
        correctCount: Number(row.correct_count),
        reviewCount: Number(row.review_count),
        nextReviewAt: sqliteDateToIso(row.next_review_at),
      })),
      mistakes: mistakes.rows.map((row) => ({
        itemKey: String(row.item_key),
        errorCount: Number(row.error_count),
        lastActivity: String(row.last_activity),
      })),
    });
  } catch (error) {
    console.error("Failed to load pinyin progress", error);
    return NextResponse.json({ message: "拼音学习记录暂时无法读取。" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      itemKey?: unknown;
      result?: unknown;
      activity?: unknown;
    };
    const itemKey = typeof body.itemKey === "string" ? body.itemKey : "";
    const result = body.result;
    const activity = typeof body.activity === "string" ? body.activity.slice(0, 40) : "";
    if (!PINYIN_BY_ID.has(itemKey) || !["correct", "wrong", "complete"].includes(String(result))) {
      return NextResponse.json({ message: "无效的拼音练习记录。" }, { status: 400 });
    }
    const resultValue = result as "correct" | "wrong" | "complete";

    await ensureDatabase();
    const db = getDb();
    const correctIncrement = resultValue === "correct" || resultValue === "complete" ? 1 : 0;
    await db.execute({
      sql: `INSERT INTO pinyin_learning_records
              (item_key, mastery, practice_count, correct_count, review_count, next_review_at)
            VALUES (?, ?, 1, ?, 1, datetime('now', ?))
            ON CONFLICT(item_key) DO UPDATE SET
              practice_count = practice_count + 1,
              correct_count = correct_count + excluded.correct_count,
              review_count = review_count + 1,
              mastery = CASE
                WHEN ? = 'wrong' THEN 'review'
                WHEN correct_count + excluded.correct_count >= 6 THEN 'mastered'
                ELSE 'learning'
              END,
              next_review_at = datetime('now', ?),
              updated_at = CURRENT_TIMESTAMP`,
      args: [
        itemKey,
        resultValue === "wrong" ? "review" : "learning",
        correctIncrement,
        resultValue === "wrong" ? "+0 days" : "+1 day",
        resultValue,
        resultValue === "wrong" ? "+0 days" : "+1 day",
      ],
    });
    if (resultValue === "wrong") {
      await db.execute({
        sql: `INSERT INTO pinyin_mistakes (item_key, error_count, last_activity)
              VALUES (?, 1, ?)
              ON CONFLICT(item_key) DO UPDATE SET
                error_count = error_count + 1,
                last_activity = excluded.last_activity,
                updated_at = CURRENT_TIMESTAMP`,
        args: [itemKey, activity],
      });
    } else {
      await db.execute({
        sql: `UPDATE pinyin_mistakes SET error_count = MAX(0, error_count - 1),
              updated_at = CURRENT_TIMESTAMP WHERE item_key = ?`,
        args: [itemKey],
      });
    }
    return NextResponse.json({ saved: true });
  } catch (error) {
    console.error("Failed to save pinyin progress", error);
    return NextResponse.json({ message: "拼音学习记录保存失败。" }, { status: 500 });
  }
}
