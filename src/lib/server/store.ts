import { promises as fs } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type {
  ApiSettingsPublic,
  ApiSettingsStored,
  HistoryEntry,
} from "@/lib/types";

const DATA_DIR = path.join(process.cwd(), ".data");
const CONFIG_PATH = path.join(DATA_DIR, "config.json");
const HISTORY_PATH = path.join(DATA_DIR, "history.json");

const DEFAULT_BASE_URL = "https://api-test.everestmaya.com";
const DEFAULT_ENV = "Staging";
const MAX_HISTORY_ENTRIES = 500;

async function ensureDataDir() {
  await fs.mkdir(DATA_DIR, { recursive: true, mode: 0o700 });
}

export function normalizeBaseUrl(url: string): string {
  const trimmed = url.trim().replace(/\/+$/, "");
  return trimmed || DEFAULT_BASE_URL;
}

function maskToken(token: string): string {
  if (!token) return "";
  if (token.length <= 8) return "••••••••";
  return `••••••${token.slice(-6)}`;
}

export async function readStoredSettings(): Promise<ApiSettingsStored | null> {
  try {
    const raw = await fs.readFile(CONFIG_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<ApiSettingsStored>;
    if (!parsed || typeof parsed !== "object") return null;
    return {
      baseUrl: normalizeBaseUrl(parsed.baseUrl || DEFAULT_BASE_URL),
      environment: (parsed.environment || DEFAULT_ENV).trim(),
      jwtToken: typeof parsed.jwtToken === "string" ? parsed.jwtToken.trim() : "",
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function getEffectiveSettings(): Promise<{
  baseUrl: string;
  environment: string;
  jwtToken: string;
  tokenSource: "file" | "env" | "none";
  updatedAt: string | null;
}> {
  const stored = await readStoredSettings();
  const envBase = process.env.MENU_API_BASE_URL?.trim();
  const envToken = process.env.MENU_API_TOKEN?.trim();
  const envName = process.env.MENU_API_ENV?.trim();

  if (stored?.jwtToken) {
    return {
      baseUrl: stored.baseUrl,
      environment: stored.environment,
      jwtToken: stored.jwtToken,
      tokenSource: "file",
      updatedAt: stored.updatedAt,
    };
  }

  if (envToken) {
    return {
      baseUrl: normalizeBaseUrl(stored?.baseUrl || envBase || DEFAULT_BASE_URL),
      environment: stored?.environment || envName || DEFAULT_ENV,
      jwtToken: envToken,
      tokenSource: "env",
      updatedAt: stored?.updatedAt || null,
    };
  }

  return {
    baseUrl: normalizeBaseUrl(stored?.baseUrl || envBase || DEFAULT_BASE_URL),
    environment: stored?.environment || envName || DEFAULT_ENV,
    jwtToken: "",
    tokenSource: "none",
    updatedAt: stored?.updatedAt || null,
  };
}

export async function getPublicSettings(): Promise<ApiSettingsPublic> {
  const eff = await getEffectiveSettings();
  return {
    baseUrl: eff.baseUrl,
    environment: eff.environment,
    hasToken: Boolean(eff.jwtToken),
    tokenPreview: eff.jwtToken ? maskToken(eff.jwtToken) : null,
    tokenSource: eff.tokenSource,
    updatedAt: eff.updatedAt,
  };
}

export async function saveSettings(input: {
  baseUrl: string;
  environment: string;
  jwtToken?: string;
}): Promise<ApiSettingsPublic> {
  await ensureDataDir();
  const existing = await readStoredSettings();
  const cleanedToken =
    typeof input.jwtToken === "string" && input.jwtToken.trim().length > 0
      ? input.jwtToken.trim().replace(/^Bearer\s+/i, "")
      : existing?.jwtToken || "";

  const next: ApiSettingsStored = {
    baseUrl: normalizeBaseUrl(input.baseUrl),
    environment: input.environment.trim() || DEFAULT_ENV,
    jwtToken: cleanedToken,
    updatedAt: new Date().toISOString(),
  };

  await fs.writeFile(CONFIG_PATH, JSON.stringify(next, null, 2), {
    encoding: "utf8",
    mode: 0o600,
  });

  return getPublicSettings();
}

export async function clearStoredToken(): Promise<ApiSettingsPublic> {
  await ensureDataDir();
  const existing = await readStoredSettings();
  const next: ApiSettingsStored = {
    baseUrl: existing?.baseUrl || DEFAULT_BASE_URL,
    environment: existing?.environment || DEFAULT_ENV,
    jwtToken: "",
    updatedAt: new Date().toISOString(),
  };
  await fs.writeFile(CONFIG_PATH, JSON.stringify(next, null, 2), {
    encoding: "utf8",
    mode: 0o600,
  });
  return getPublicSettings();
}

export async function readHistory(): Promise<HistoryEntry[]> {
  try {
    const raw = await fs.readFile(HISTORY_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export async function appendHistory(
  entry: Omit<HistoryEntry, "id" | "timestamp">
): Promise<HistoryEntry> {
  await ensureDataDir();
  const current = await readHistory();
  const full: HistoryEntry = {
    ...entry,
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
  };
  const next = [full, ...current].slice(0, MAX_HISTORY_ENTRIES);
  await fs.writeFile(HISTORY_PATH, JSON.stringify(next, null, 2), {
    encoding: "utf8",
    mode: 0o600,
  });
  return full;
}

export async function clearHistory(): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(HISTORY_PATH, "[]", { encoding: "utf8", mode: 0o600 });
}
