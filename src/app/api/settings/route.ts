import { NextResponse } from "next/server";
import {
  clearStoredToken,
  getPublicSettings,
  saveSettings,
} from "@/lib/server/store";

export async function GET() {
  const settings = await getPublicSettings();
  return NextResponse.json(settings);
}

export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as {
      baseUrl?: string;
      environment?: string;
      jwtToken?: string;
    };
    const baseUrl = typeof body.baseUrl === "string" ? body.baseUrl.trim() : "";
    if (!baseUrl) {
      return NextResponse.json(
        { error: "API Base URL is required" },
        { status: 400 }
      );
    }
    try {
      const parsed = new URL(baseUrl);
      if (!["http:", "https:"].includes(parsed.protocol)) {
        return NextResponse.json(
          { error: "API Base URL must start with http:// or https://" },
          { status: 400 }
        );
      }
    } catch {
      return NextResponse.json(
        { error: "Enter a valid API Base URL" },
        { status: 400 }
      );
    }

    const saved = await saveSettings({
      baseUrl,
      environment: typeof body.environment === "string" ? body.environment : "Staging",
      jwtToken: typeof body.jwtToken === "string" ? body.jwtToken : undefined,
    });
    return NextResponse.json(saved);
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload" },
      { status: 400 }
    );
  }
}

export async function DELETE() {
  const updated = await clearStoredToken();
  return NextResponse.json(updated);
}
