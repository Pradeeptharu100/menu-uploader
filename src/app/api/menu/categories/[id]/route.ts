import { NextResponse } from "next/server";
import { callExternalApi } from "@/lib/server/external-api";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) {
    return NextResponse.json(
      {
        ok: false,
        httpStatus: 400,
        durationMs: 0,
        endpoint: `/menu/categories/${id}/`,
        method: "PATCH",
        message: "Invalid category ID",
        error: "ID must be alphanumeric.",
        returnedId: null,
        data: null,
      },
      { status: 400 }
    );
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        {
          ok: false,
          httpStatus: 400,
          durationMs: 0,
          endpoint: `/menu/categories/${id}/`,
          method: "PATCH",
          message: "Expected a JSON object",
          error: "Send one category object per PATCH request.",
          returnedId: null,
          data: null,
        },
        { status: 400 }
      );
    }

    const title =
      typeof body.title === "string" && body.title.trim()
        ? body.title.trim()
        : `Category #${id}`;

    const result = await callExternalApi({
      method: "PATCH",
      endpoint: `/menu/categories/${encodeURIComponent(id)}/`,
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
        durationMs: 0,
        endpoint: `/menu/categories/${id}/`,
        method: "PATCH",
        message: "Invalid JSON body",
        error: "Request body must be valid JSON.",
        returnedId: null,
        data: null,
      },
      { status: 400 }
    );
  }
}
