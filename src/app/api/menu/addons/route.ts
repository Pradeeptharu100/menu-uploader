import { NextResponse } from "next/server";
import { callExternalApi } from "@/lib/server/external-api";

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
            message: "Expected a single addon option object",
            error: "Send one addon option object per POST request.",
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
        : "Untitled addon option";

    const result = await callExternalApi({
      method: "POST",
      endpoint: "/menu/addons/",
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
        message: "Invalid addon option payload",
        error: "Could not parse addon option request data.",
        returnedId: null,
        data: null,
      },
      { status: 400 }
    );
  }
}
