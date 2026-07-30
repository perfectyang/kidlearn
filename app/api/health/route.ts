import { NextResponse } from "next/server";
import { ensureDatabase, getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureDatabase();
    await getDb().execute("SELECT 1 FROM characters LIMIT 1");
    return NextResponse.json({
      status: "ok",
      database: "connected",
      engine: "sqlite",
    });
  } catch (error) {
    console.error("Health check failed", error);
    return NextResponse.json(
      {
        status: "error",
        database: "disconnected",
        engine: "sqlite",
      },
      { status: 503 },
    );
  }
}
