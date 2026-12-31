import { NextResponse } from "next/server";
import { callExternalApi } from "@/lib/server/external-api";

export async function DELETE(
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
        endpoint: `/menu/items/${id}/`,
        method: "DELETE",
        message: "Invalid food item ID",
        error: "ID must be alphanumeric.",
        returnedId: null,
        data: null,
      },
      { status: 400 }
    );
  }

  const { searchParams } = new URL(request.url);
  const title = searchParams.get("title") || `Food item #${id}`;

  const result = await callExternalApi({
    method: "DELETE",
    endpoint: `/menu/items/${encodeURIComponent(id)}/`,
    resource: "items",
    recordTitle: title,
  });

  return NextResponse.json(result);
}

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
        endpoint: `/menu/items/${id}/`,
        method: "PATCH",
        message: "Invalid food item ID",
        error: "ID must be alphanumeric.",
        returnedId: null,
        data: null,
      },
      { status: 400 }
    );
  }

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
            for (const item of val) fd.append(key, String(item));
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
            durationMs: 0,
            endpoint: `/menu/items/${id}/`,
            method: "PATCH",
            message: "Expected a JSON object",
            error: "Send one food item object per PATCH request.",
            returnedId: null,
            data: null,
          },
          { status: 400 }
        );
      }
      for (const [key, val] of Object.entries(body)) {
        if (key === "image" || val === undefined || val === null || val === "") continue;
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
        : `Food item #${id}`;

    const result = await callExternalApi({
      method: "PATCH",
      endpoint: `/menu/items/${encodeURIComponent(id)}/`,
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
        durationMs: 0,
        endpoint: `/menu/items/${id}/`,
        method: "PATCH",
        message: "Invalid food item patch payload",
        error: "Could not parse PATCH request data.",
        returnedId: null,
        data: null,
      },
      { status: 400 }
    );
  }
}
