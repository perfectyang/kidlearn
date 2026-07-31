import { NextRequest, NextResponse } from "next/server";
import { pronunciationChoicesForText } from "@/lib/pronunciation-choices";

export async function GET(request: NextRequest) {
  const text = request.nextUrl.searchParams.get("text")?.slice(0, 500) ?? "";
  return NextResponse.json({
    choices: pronunciationChoicesForText(text).slice(0, 80),
  });
}
