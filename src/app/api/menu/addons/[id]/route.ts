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
        endpoint: `/menu/addons/${id}/`,
        method: "PATCH",
        message: "Invalid addon option ID",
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
          if (key === "image" || val === undefined || val === null) continue;
          if (typeof val === "string" && val === "" && key !== "description") continue;
          if (Array.isArray(val)) {
            fd.append(key, JSON.stringify(val));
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
            endpoint: `/menu/addons/${id}/`,
            method: "PATCH",
            message: "Expected a JSON object",
            error: "Send one addon option object per PATCH request.",
            returnedId: null,
            data: null,
          },
          { status: 400 }
        );
      }
      for (const [key, val] of Object.entries(body)) {
        if (key === "image" || val === undefined || val === null) continue;
        if (typeof val === "string" && val === "" && key !== "description") continue;
        if (Array.isArray(val)) {
          fd.append(key, JSON.stringify(val));
        } else {
          fd.append(key, String(val));
        }
        summary[key] = val;
      }
    }

    const title =
      typeof summary.title === "string" && summary.title.trim()
        ? summary.title.trim()
        : `Addon option #${id}`;

    const result = await callExternalApi({
      method: "PATCH",
      endpoint: `/menu/addons/${encodeURIComponent(id)}/`,
      resource: "addons",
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
        endpoint: `/menu/addons/${id}/`,
        method: "PATCH",
        message: "Invalid addon option patch payload",
        error: "Could not parse PATCH request data.",
        returnedId: null,
        data: null,
      },
      { status: 400 }
    );
  }
}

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
        endpoint: `/menu/addons/${id}/`,
        method: "DELETE",
        message: "Invalid addon option ID",
        error: "ID must be alphanumeric.",
        returnedId: null,
        data: null,
      },
      { status: 400 }
    );
  }

  const { searchParams } = new URL(request.url);
  const title = searchParams.get("title") || `Addon option #${id}`;

  const result = await callExternalApi({
    method: "DELETE",
    endpoint: `/menu/addons/${encodeURIComponent(id)}/`,
    resource: "addons",
    recordTitle: title,
  });

  return NextResponse.json(result);
}
