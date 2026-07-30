import { NextRequest, NextResponse } from "next/server";
import { ensureDatabase, getDb } from "@/lib/db";

type Params = { params: Promise<{ id: string }> };
type ReviewRow = { review_count: number };

export async function POST(request: NextRequest, { params }: Params) {
  const { id: rawId } = await params;
  const id = Number(rawId);

  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ message: "无效的生字编号。" }, { status: 400 });
  }

  try {
    await ensureDatabase();
    const db = getDb();
    const body = (await request.json()) as { result?: unknown };
    const result = body.result;
    if (result !== "again" && result !== "know") {
      return NextResponse.json({ message: "无效的复习结果。" }, { status: 400 });
    }

    const transaction = await db.transaction("write");
    try {
      const query = await transaction.execute({
        sql: "SELECT review_count FROM characters WHERE id = ?",
        args: [id],
      });
      const row = query.rows[0] as unknown as ReviewRow | undefined;
      if (!row) {
        await transaction.rollback();
        return NextResponse.json({ message: "没有找到这个字。" }, { status: 404 });
      }

      const nextCount = Number(row.review_count) + 1;
      const intervals = [1, 2, 4, 7, 15, 30];
      const days =
        result === "again"
          ? 0
          : intervals[Math.min(nextCount - 1, intervals.length - 1)];
      const mastery =
        result === "again"
          ? "review"
          : nextCount >= 4
            ? "mastered"
            : "learning";

      const update = await transaction.execute({
        sql:
          `UPDATE characters
           SET mastery = ?,
               review_count = ?,
               next_review_at = datetime('now', ?)
           WHERE id = ?`,
        args: [mastery, nextCount, `+${days} days`, id],
      });
      await transaction.execute({
        sql: "INSERT INTO review_logs (character_id, result) VALUES (?, ?)",
        args: [id, result],
      });
      await transaction.commit();

      return NextResponse.json({
        updated: update.rowsAffected === 1,
        mastery,
        days,
      });
    } catch (error) {
      await transaction.rollback();
      throw error;
    } finally {
      transaction.close();
    }
  } catch (error) {
    console.error("Failed to save review", error);
    return NextResponse.json(
      { message: "复习结果保存失败，请稍后再试。" },
      { status: 500 },
    );
  }
}
