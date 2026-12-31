import { appendHistory, getEffectiveSettings } from "@/lib/server/store";
import type { ProxyApiResponse, ResourceKey } from "@/lib/types";

const REQUEST_TIMEOUT_MS = 25_000;

export function extractReturnedId(payload: unknown): string | number | null {
  if (!payload || typeof payload !== "object") return null;
  const obj = payload as Record<string, unknown>;
  if (obj.data && typeof obj.data === "object") {
    const data = obj.data as Record<string, unknown>;
    if (typeof data.id === "number" || typeof data.id === "string") {
      return data.id;
    }
  }
  if (typeof obj.id === "number" || typeof obj.id === "string") {
    return obj.id;
  }
  return null;
}

export function extractMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== "object") return fallback;
  const obj = payload as Record<string, unknown>;
  if (typeof obj.message === "string" && obj.message.trim()) return obj.message;
  if (typeof obj.detail === "string" && obj.detail.trim()) return obj.detail;
  if (typeof obj.error === "string" && obj.error.trim()) return obj.error;
  return fallback;
}

function summarizeError(payload: unknown, httpStatus: number | null): string {
  if (!payload) return httpStatus ? `HTTP ${httpStatus}` : "Request failed";
  if (typeof payload === "string") return payload.slice(0, 300);
  if (typeof payload === "object") {
    const obj = payload as Record<string, unknown>;
    if (typeof obj.detail === "string") return obj.detail;
    if (typeof obj.message === "string" && obj.errors) {
      return `${obj.message}: ${JSON.stringify(obj.errors).slice(0, 220)}`;
    }
    if (typeof obj.message === "string") return obj.message;
    if (obj.errors) return JSON.stringify(obj.errors).slice(0, 260);
    return JSON.stringify(obj).slice(0, 260);
  }
  return httpStatus ? `HTTP ${httpStatus}` : "Request failed";
}

function redactSummary(input?: Record<string, unknown> | null) {
  if (!input) return null;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) {
    if (/token|authorization|secret|password/i.test(k)) {
      out[k] = "[redacted]";
    } else if (v instanceof File) {
      out[k] = `[file: ${v.name || "upload"}, ${v.size} bytes]`;
    } else {
      out[k] = v;
    }
  }
  return out;
}

export async function callExternalApi<T = unknown>(options: {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  endpoint: string; // e.g. "/menu/categories/?offset=0&limit=50"
  resource: ResourceKey | "settings" | "detail";
  recordTitle?: string;
  jsonBody?: Record<string, unknown>;
  formData?: FormData;
  requestSummary?: Record<string, unknown> | null;
  logHistory?: boolean;
}): Promise<ProxyApiResponse<T>> {
  const {
    method,
    endpoint,
    resource,
    recordTitle = endpoint,
    jsonBody,
    formData,
    requestSummary,
    logHistory = true,
  } = options;

  const settings = await getEffectiveSettings();
  if (!settings.jwtToken) {
    return {
      ok: false,
      httpStatus: 401,
      durationMs: 0,
      endpoint,
      method,
      message: "API token not configured",
      error: "Add your JWT token in API Settings before calling external endpoints.",
      returnedId: null,
      data: null as T,
    };
  }

  const url = `${settings.baseUrl}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${settings.jwtToken}`,
    Accept: "application/json",
  };

  let body: BodyInit | undefined;
  if (method === "POST" || method === "PATCH") {
    if (formData) {
      body = formData;
      // Do NOT set Content-Type manually for FormData so fetch adds the multipart boundary
    } else if (jsonBody) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(jsonBody);
    }
  }

  const startedAt = Date.now();
  try {
    const res = await fetch(url, {
      method,
      headers,
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    const durationMs = Date.now() - startedAt;
    const rawText = await res.text();
    let parsed: unknown = rawText;
    if (rawText.trim()) {
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = rawText;
      }
    } else {
      parsed = null;
    }

    const ok = res.ok;
    const returnedId = ok ? extractReturnedId(parsed) : null;
    const message = ok
      ? extractMessage(parsed, `HTTP ${res.status} OK`)
      : summarizeError(parsed, res.status);
    const error = ok ? null : summarizeError(parsed, res.status);

    let historyId: string | undefined;
    if (logHistory) {
      const saved = await appendHistory({
        operation: method,
        resource,
        endpoint,
        recordTitle,
        durationMs,
        httpStatus: res.status,
        status: ok ? "success" : "failed",
        returnedId,
        message,
        error,
        requestSummary: redactSummary(requestSummary ?? jsonBody ?? null),
        responseBody: parsed,
      });
      historyId = saved.id;
    }

    return {
      ok,
      httpStatus: res.status,
      durationMs,
      endpoint,
      method,
      message,
      error,
      returnedId,
      data: parsed as T,
      historyId,
    };
  } catch (err) {
    const durationMs = Date.now() - startedAt;
    const isTimeout =
      err instanceof Error &&
      (err.name === "TimeoutError" || err.name === "AbortError");
    const errMsg = isTimeout
      ? `Request timed out after ${REQUEST_TIMEOUT_MS / 1000}s. Verify whether the record was created before retrying.`
      : err instanceof Error
        ? err.message
        : "Network error contacting external API";

    let historyId: string | undefined;
    if (logHistory) {
      const saved = await appendHistory({
        operation: method,
        resource,
        endpoint,
        recordTitle,
        durationMs,
        httpStatus: null,
        status: method === "POST" ? "uncertain" : "failed",
        returnedId: null,
        message: isTimeout ? "Timed out" : "Network error",
        error: errMsg,
        requestSummary: redactSummary(requestSummary ?? jsonBody ?? null),
        responseBody: null,
      });
      historyId = saved.id;
    }

    return {
      ok: false,
      httpStatus: null,
      durationMs,
      endpoint,
      method,
      message: isTimeout ? "Timed out" : "Network error",
      error: errMsg,
      returnedId: null,
      uncertain: method === "POST",
      data: null as T,
      historyId,
    };
  }
}

export function normalizeResponseList(
  payload: unknown
): {
  items: Record<string, unknown>[];
  total: number | null;
  hasNext: boolean;
  hasPrevious: boolean;
  rawShape: string;
} {
  if (Array.isArray(payload)) {
    return {
      items: payload.filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === "object"),
      total: payload.length,
      hasNext: false,
      hasPrevious: false,
      rawShape: "array",
    };
  }
  if (payload && typeof payload === "object") {
    const obj = payload as Record<string, unknown>;
    if (Array.isArray(obj.results)) {
      return {
        items: obj.results.filter(
          (x): x is Record<string, unknown> => Boolean(x) && typeof x === "object"
        ),
        total: typeof obj.count === "number" ? obj.count : obj.results.length,
        hasNext: Boolean(obj.next),
        hasPrevious: Boolean(obj.previous),
        rawShape: "paginated.results",
      };
    }
    if (Array.isArray(obj.data)) {
      return {
        items: obj.data.filter(
          (x): x is Record<string, unknown> => Boolean(x) && typeof x === "object"
        ),
        total: typeof obj.count === "number" ? obj.count : obj.data.length,
        hasNext: Boolean(obj.next),
        hasPrevious: Boolean(obj.previous),
        rawShape: "envelope.data[]",
      };
    }
    if (obj.data && typeof obj.data === "object") {
      const inner = obj.data as Record<string, unknown>;
      if (Array.isArray(inner.results)) {
        return {
          items: inner.results.filter(
            (x): x is Record<string, unknown> => Boolean(x) && typeof x === "object"
          ),
          total: typeof inner.count === "number" ? inner.count : inner.results.length,
          hasNext: Boolean(inner.next),
          hasPrevious: Boolean(inner.previous),
          rawShape: "envelope.data.results",
        };
      }
      if (Array.isArray(inner.items)) {
        return {
          items: inner.items.filter(
            (x): x is Record<string, unknown> => Boolean(x) && typeof x === "object"
          ),
          total: typeof inner.count === "number" ? inner.count : inner.items.length,
          hasNext: Boolean(inner.next),
          hasPrevious: Boolean(inner.previous),
          rawShape: "envelope.data.items",
        };
      }
    }
    if (Array.isArray(obj.items)) {
      return {
        items: obj.items.filter(
          (x): x is Record<string, unknown> => Boolean(x) && typeof x === "object"
        ),
        total: typeof obj.count === "number" ? obj.count : obj.items.length,
        hasNext: Boolean(obj.next),
        hasPrevious: Boolean(obj.previous),
        rawShape: "object.items",
      };
    }
  }
  return {
    items: [],
    total: null,
    hasNext: false,
    hasPrevious: false,
    rawShape: "unknown",
  };
}
