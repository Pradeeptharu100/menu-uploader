import { NextResponse } from "next/server";
import { callExternalApi } from "@/lib/server/external-api";

export async function POST() {
  const result = await callExternalApi({
    method: "GET",
    endpoint: "/menu/categories/?query=&sort=asc&offset=0&limit=1",
    resource: "settings",
    recordTitle: "Test connection",
    logHistory: false,
  });
  return NextResponse.json(result, { status: result.ok ? 200 : 200 });
}
