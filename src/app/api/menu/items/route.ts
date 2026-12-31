import { NextResponse } from "next/server";
import { callExternalApi } from "@/lib/server/external-api";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const offset = searchParams.get("offset") ?? "0";
  const limit = searchParams.get("limit") ?? "20";
  const query = searchParams.get("query");
  const params = new URLSearchParams({ offset, limit });
  if (query) params.set("query", query);

  const result = await callExternalApi({
    method: "GET",
    endpoint: `/menu/items/?${params.toString()}`,
    resource: "items",
    recordTitle: `List food items (offset=${offset}, limit=${limit})`,
    logHistory: false,
  });

  return NextResponse.json(result);
}

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type") || "";
  const fd = new FormData();
  const summary: Record<string, unknown> = {};

  try {
    if (contentType.includes("multipart/form-data")) {
      const incoming = await request.formData();
      const rawRecord = incoming.get("record");
      if (typeof rawRecord === "string") {
        const parsed = JSON.parse(rawRecord) as Record<string, unknown>;
        for (const [key, val] of Object.entries(parsed)) {
          if (key === "image" || val === undefined || val === null || val === "") continue;
          if (Array.isArray(val)) {
            for (const item of val) {
              fd.append(key, String(item));
            }
          } else {
            fd.append(key, String(val));
          }
          summary[key] = val;
        }
      }
      const imageFile = incoming.get("image");
      if (imageFile instanceof File && imageFile.size > 0) {
        fd.append("image", imageFile, imageFile.name);
        summary.image = `[file: ${imageFile.name}, ${imageFile.size} bytes]`;
      }
    } else {
      const body = (await request.json()) as Record<string, unknown>;
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        return NextResponse.json(
          {
            ok: false,
            httpStatus: 400,
            message: "Expected a single food item object",
            error: "Send one food item object per POST request.",
            returnedId: null,
            data: null,
          },
          { status: 400 }
        );
      }
      for (const [key, val] of Object.entries(body)) {
        if (key === "image") continue;
        if (val === undefined || val === null || val === "") continue;
        if (Array.isArray(val)) {
          for (const item of val) fd.append(key, String(item));
        } else {
          fd.append(key, String(val));
        }
        summary[key] = val;
      }
    }

    const title =
      typeof summary.title === "string" && summary.title.trim()
        ? summary.title.trim()
        : "Untitled food item";

    const result = await callExternalApi({
      method: "POST",
      endpoint: "/menu/items/",
      resource: "items",
      recordTitle: title,
      formData: fd,
      requestSummary: summary,
    });

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      {
        ok: false,
        httpStatus: 400,
        message: "Invalid food item payload",
        error: "Could not parse food item request data.",
        returnedId: null,
        data: null,
      },
      { status: 400 }
    );
  }
}
