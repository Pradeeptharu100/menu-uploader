import { NextResponse } from "next/server";
import { callExternalApi } from "@/lib/server/external-api";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const sort = searchParams.get("sort") ?? "asc";
  const offset = searchParams.get("offset") ?? "0";
  const limit = searchParams.get("limit") ?? "20";
  const query = searchParams.get("query");
  const params = new URLSearchParams({ sort, offset, limit });
  if (query) params.set("query", query);

  const result = await callExternalApi({
    method: "GET",
    endpoint: `/menu/addon-categories/?${params.toString()}`,
    resource: "addon-categories",
    recordTitle: `List addon categories (offset=${offset}, limit=${limit})`,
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
          message: "Expected a single addon category object",
          error: "Send one addon category object per POST request.",
          returnedId: null,
          data: null,
        },
        { status: 400 }
      );
    }

    const title =
      typeof body.title === "string" && body.title.trim()
        ? body.title.trim()
        : "Untitled addon category";

    const result = await callExternalApi({
      method: "POST",
      endpoint: "/menu/addon-categories/",
      resource: "addon-categories",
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
