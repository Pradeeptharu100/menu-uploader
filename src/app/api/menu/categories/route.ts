import { NextResponse } from "next/server";
import { callExternalApi } from "@/lib/server/external-api";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("query") ?? "";
  const sort = searchParams.get("sort") ?? "asc";
  const offset = searchParams.get("offset") ?? "0";
  const limit = searchParams.get("limit") ?? "50";
  const qs = new URLSearchParams({ query, sort, offset, limit }).toString();

  const result = await callExternalApi({
    method: "GET",
    endpoint: `/menu/categories/?${qs}`,
    resource: "categories",
    recordTitle: `List categories (offset=${offset}, limit=${limit})`,
    logHistory: false,
  });

  return NextResponse.json(result);
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        {
          ok: false,
          httpStatus: 400,
          message: "Expected a single category object",
          error: "Send one category object per POST request.",
          returnedId: null,
          data: null,
        },
        { status: 400 }
      );
    }

    const title = typeof body.title === "string" && body.title.trim() ? body.title.trim() : "Untitled category";
    const result = await callExternalApi({
      method: "POST",
      endpoint: "/menu/categories/",
      resource: "categories",
      recordTitle: title,
      jsonBody: body,
      requestSummary: body,
    });

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      {
        ok: false,
        httpStatus: 400,
        message: "Invalid JSON body",
        error: "Request body must be valid JSON.",
        returnedId: null,
        data: null,
      },
      { status: 400 }
    );
  }
}
