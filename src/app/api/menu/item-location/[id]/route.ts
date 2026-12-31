import { NextResponse } from "next/server";
import { callExternalApi } from "@/lib/server/external-api";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) {
    return NextResponse.json(
      {
        ok: false,
        httpStatus: 400,
        message: "Invalid item-location ID",
        error: "ID must be alphanumeric.",
        returnedId: null,
        data: null,
      },
      { status: 400 }
    );
  }

  const result = await callExternalApi({
    method: "GET",
    endpoint: `/menu/item-location/${encodeURIComponent(id)}/`,
    resource: "detail",
    recordTitle: `Item location #${id}`,
    logHistory: false,
  });

  return NextResponse.json(result);
}
