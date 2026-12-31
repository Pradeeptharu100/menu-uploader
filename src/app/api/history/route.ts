import { NextResponse } from "next/server";
import { clearHistory, readHistory } from "@/lib/server/store";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const limit = Math.min(Number(searchParams.get("limit") || 200), 500);
  const resource = searchParams.get("resource");
  const status = searchParams.get("status");

  let entries = await readHistory();
  if (resource && resource !== "all") {
    entries = entries.filter((e) => e.resource === resource);
  }
  if (status && status !== "all") {
    entries = entries.filter((e) => e.status === status);
  }

  return NextResponse.json({
    total: entries.length,
    entries: entries.slice(0, limit),
  });
}

export async function DELETE() {
  await clearHistory();
  return NextResponse.json({ ok: true });
}
