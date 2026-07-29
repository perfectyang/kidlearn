import { NextRequest, NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "@/lib/db";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, { params }: Params) {
  const { id: rawId } = await params;
  const id = Number(rawId);

  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ message: "无效的生字编号。" }, { status: 400 });
  }

  try {
    const body = (await request.json()) as { result?: unknown };
    const result = body.result;
    if (result !== "again" && result !== "know") {
      return NextResponse.json({ message: "无效的复习结果。" }, { status: 400 });
    }

    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.query<RowDataPacket[]>(
        "SELECT review_count FROM characters WHERE id = ? FOR UPDATE",
        [id],
      );
      if (!rows.length) {
        await connection.rollback();
        return NextResponse.json({ message: "没有找到这个字。" }, { status: 404 });
      }

      const nextCount = Number(rows[0].review_count) + 1;
      const intervals = [1, 2, 4, 7, 15, 30];
      const days = result === "again" ? 0 : intervals[Math.min(nextCount - 1, intervals.length - 1)];
      const mastery =
        result === "again" ? "review" : nextCount >= 4 ? "mastered" : "learning";

      const [update] = await connection.execute<ResultSetHeader>(
        `UPDATE characters
         SET mastery = ?,
             review_count = ?,
             next_review_at = DATE_ADD(NOW(), INTERVAL ? DAY)
         WHERE id = ?`,
        [mastery, nextCount, days, id],
      );
      await connection.execute(
        "INSERT INTO review_logs (character_id, result) VALUES (?, ?)",
        [id, result],
      );
      await connection.commit();

      return NextResponse.json({ updated: update.affectedRows === 1, mastery, days });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error("Failed to save review", error);
    return NextResponse.json(
      { message: "复习结果保存失败，请稍后再试。" },
      { status: 500 },
    );
  }
}
