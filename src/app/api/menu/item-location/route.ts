import { NextResponse } from "next/server";
import { callExternalApi } from "@/lib/server/external-api";
import type { AddonEncodingMode } from "@/lib/types";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("query") ?? "";
  const ordering = searchParams.get("ordering") ?? "title";
  const location_id = searchParams.get("location_id") ?? "";
  const limit = searchParams.get("limit") ?? "500";
  const offset = searchParams.get("offset") ?? "0";
  const category_id = searchParams.get("category_id") ?? "";

  const params = new URLSearchParams({ query, ordering, limit, offset });
  if (location_id) params.set("location_id", location_id);
  if (category_id) params.set("category_id", category_id);

  const result = await callExternalApi({
    method: "GET",
    endpoint: `/menu/item-location/?${params.toString()}`,
    resource: "item-location",
    recordTitle: `List published items (offset=${offset}, limit=${limit})`,
    logHistory: false,
  });

  return NextResponse.json(result);
}

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") || "";
    let record: Record<string, unknown>;
    let addonEncoding: AddonEncodingMode = "repeated";
    let imageFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const incoming = await request.formData();
      const rawRecord = incoming.get("record");
      if (typeof rawRecord !== "string") {
        return NextResponse.json(
          { ok: false, httpStatus: 400, message: "Missing record JSON", error: "Expected 'record' field.", returnedId: null, data: null },
          { status: 400 }
        );
      }
      record = JSON.parse(rawRecord) as Record<string, unknown>;
      const enc = incoming.get("addonEncoding");
      if (enc === "repeated" || enc === "json" || enc === "brackets") {
        addonEncoding = enc;
      }
      const img = incoming.get("image");
      if (img instanceof File && img.size > 0) imageFile = img;
    } else {
      const body = (await request.json()) as {
        record?: Record<string, unknown>;
        addonEncoding?: AddonEncodingMode;
      } & Record<string, unknown>;
      if (body.record && typeof body.record === "object") {
        record = body.record;
        if (
          body.addonEncoding === "repeated" ||
          body.addonEncoding === "json" ||
          body.addonEncoding === "brackets"
        ) {
          addonEncoding = body.addonEncoding;
        }
      } else {
        record = body;
      }
    }

    const fd = new FormData();
    const summary: Record<string, unknown> = { _addonEncoding: addonEncoding };

    for (const [key, val] of Object.entries(record)) {
      if (key === "image" || val === undefined || val === null) continue;
      if (key === "addon_categories_id" && Array.isArray(val)) {
        summary[key] = val;
        if (addonEncoding === "json") {
          fd.append("addon_categories_id", JSON.stringify(val));
        } else if (addonEncoding === "brackets") {
          for (const id of val) fd.append("addon_categories_id[]", String(id));
        } else {
          for (const id of val) fd.append("addon_categories_id", String(id));
        }
        continue;
      }
      if (Array.isArray(val)) {
        for (const item of val) fd.append(key, String(item));
      } else {
        fd.append(key, String(val));
      }
      summary[key] = val;
    }

    if (imageFile) {
      fd.append("image", imageFile, imageFile.name);
      summary.image = `[file: ${imageFile.name}, ${imageFile.size} bytes]`;
    }

    const title =
      typeof record.item_title === "string" && record.item_title.trim()
        ? record.item_title.trim()
        : record.item_id != null
          ? `Item #${record.item_id} @ Loc #${record.location_id ?? "?"}`
          : "Published menu item";

    const result = await callExternalApi({
      method: "POST",
      endpoint: "/menu/item-location/",
      resource: "item-location",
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
        message: "Invalid publish item payload",
        error: "Could not parse item-location request data.",
        returnedId: null,
        data: null,
      },
      { status: 400 }
    );
  }
}
