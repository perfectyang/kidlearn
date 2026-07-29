import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

type Params = { params: Promise<{ character: string }> };

const SINGLE_HAN_CHARACTER = /^[\u3400-\u4dbf\u4e00-\u9fff]$/u;

export async function GET(_request: Request, { params }: Params) {
  const { character } = await params;
  if (!SINGLE_HAN_CHARACTER.test(character)) {
    return NextResponse.json({ message: "无效的汉字。" }, { status: 400 });
  }

  try {
    const data = await readFile(
      path.join(process.cwd(), "node_modules/hanzi-writer-data", `${character}.json`),
    );
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error ? error.code : undefined;
    if (code !== "ENOENT") console.error("Failed to load stroke-order data", error);
    return NextResponse.json({ message: "暂时没有这个字的笔顺数据。" }, { status: 404 });
  }
}
