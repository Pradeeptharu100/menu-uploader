export type ResourceKey =
  | "categories"
  | "items"
  | "addon-categories"
  | "addons"
  | "item-location";

export type AddonEncodingMode = "repeated" | "json" | "brackets";

export interface ApiSettingsPublic {
  baseUrl: string;
  environment: string;
  hasToken: boolean;
  tokenPreview: string | null;
  tokenSource: "file" | "env" | "none";
  tokenExpiresAt: string | null;
  tokenDaysRemaining: number | null;
  tokenIsExpired: boolean;
  updatedAt: string | null;
}

export interface ApiSettingsStored {
  baseUrl: string;
  environment: string;
  jwtToken: string;
  updatedAt: string;
}

export interface HistoryEntry {
  id: string;
  operation: "GET" | "POST" | "PATCH" | "DELETE";
  resource: ResourceKey | "settings" | "detail";
  endpoint: string;
  recordTitle: string;
  timestamp: string;
  durationMs: number;
  httpStatus: number | null;
  status: "success" | "failed" | "uncertain";
  returnedId: string | number | null;
  message: string;
  error: string | null;
  requestSummary?: Record<string, unknown> | null;
  responseBody: unknown;
}

export interface ProxyApiResponse<T = unknown> {
  ok: boolean;
  httpStatus: number | null;
  durationMs: number;
  endpoint: string;
  method: "GET" | "POST" | "PATCH" | "DELETE";
  message: string;
  error: string | null;
  returnedId: string | number | null;
  uncertain?: boolean;
  data: T;
  historyId?: string;
}

export interface BulkRowResult {
  index: number;
  record: Record<string, unknown>;
  title: string;
  status: "pending" | "running" | "success" | "failed" | "skipped" | "uncertain";
  httpStatus: number | null;
  returnedId: string | number | null;
  message: string;
  error: string | null;
  responseBody: unknown;
  durationMs?: number;
}

export interface NormalizedList<T = Record<string, unknown>> {
  items: T[];
  total: number | null;
  hasNext: boolean;
  hasPrevious: boolean;
  rawShape: string;
}

export interface DashboardSummary {
  configured: boolean;
  baseUrl: string;
  environment: string;
  connectionStatus: "connected" | "error" | "not_configured";
  connectionMessage: string;
  counts: {
    categories: number | null;
    items: number | null;
    addonCategories: number | null;
    publishedItems: number | null;
    addonOptionsObserved: number | null;
  };
  errors: Record<string, string>;
  recentHistory: HistoryEntry[];
}
