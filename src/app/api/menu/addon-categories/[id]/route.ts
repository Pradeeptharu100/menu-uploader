import { NextResponse } from "next/server";
import { callExternalApi } from "@/lib/server/external-api";

type Context = { params: Promise<{ id: string }> };

function invalid(method: "PATCH" | "DELETE", message: string) {
  return NextResponse.json(
    { ok: false, httpStatus: 400, method, message, error: message, returnedId: null, data: null },
    { status: 400 }
  );
}

export async function PATCH(request: Request, { params }: Context) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) return invalid("PATCH", "Invalid addon category ID");

  let incoming: FormData;
  try {
    incoming = await request.formData();
  } catch {
    return invalid("PATCH", "Expected multipart form data");
  }

  const formData = new FormData();
  const summary: Record<string, string> = {};
  for (const key of ["title", "maximum_order", "minimum_requirements", "select_type"]) {
    const value = incoming.get(key);
    if (typeof value === "string") {
      formData.append(key, value);
      summary[key] = value;
    }
  }
  if (!Object.keys(summary).length) return invalid("PATCH", "No addon category fields supplied");

  const result = await callExternalApi({
    method: "PATCH",
    endpoint: `/menu/addon-categories/${id}/`,
    resource: "addon-categories",
    recordTitle: summary.title || `Addon category #${id}`,
    formData,
    requestSummary: summary,
  });
  return NextResponse.json(result);
}

export async function DELETE(request: Request, { params }: Context) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) return invalid("DELETE", "Invalid addon category ID");
  const title = new URL(request.url).searchParams.get("title");
  const result = await callExternalApi({
    method: "DELETE",
    endpoint: `/menu/addon-categories/${id}/`,
    resource: "addon-categories",
    recordTitle: title || `Addon category #${id}`,
  });
  return NextResponse.json(result);
}
