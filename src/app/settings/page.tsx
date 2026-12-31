"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, AlertCircle, PlugZap, Save, Trash2, Shield } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { JsonViewer } from "@/components/json-viewer";
import type { ApiSettingsPublic, ProxyApiResponse } from "@/lib/types";

export default function SettingsPage() {
  const [settings, setSettings] = useState<ApiSettingsPublic | null>(null);
  const [baseUrl, setBaseUrl] = useState("https://api-test.everestmaya.com");
  const [environment, setEnvironment] = useState("Staging");
  const [jwtToken, setJwtToken] = useState("");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [testResult, setTestResult] = useState<ProxyApiResponse | null>(null);

  useEffect(() => {
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: ApiSettingsPublic) => {
        setSettings(data);
        setBaseUrl(data.baseUrl);
        setEnvironment(data.environment);
      })
      .catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseUrl,
          environment,
          jwtToken: jwtToken.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: json.error || "Failed to save settings" });
      } else {
        setSettings(json as ApiSettingsPublic);
        setJwtToken("");
        setNotice({
          type: "ok",
          text: "Settings saved securely on the server.",
        });
      }
    } catch {
      setNotice({ type: "err", text: "Network error while saving settings." });
    } finally {
      setSaving(false);
    }
  };

  const handleClearToken = async () => {
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/settings", { method: "DELETE" });
      const json = (await res.json()) as ApiSettingsPublic;
      setSettings(json);
      setJwtToken("");
      setTestResult(null);
      setNotice({ type: "ok", text: "Stored JWT token cleared from server." });
    } catch {
      setNotice({ type: "err", text: "Failed to clear token." });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/settings/test", { method: "POST" });
      const json = (await res.json()) as ProxyApiResponse;
      setTestResult(json);
    } catch {
      setTestResult({
        ok: false,
        httpStatus: null,
        durationMs: 0,
        endpoint: "/menu/categories/?offset=0&limit=1",
        method: "GET",
        message: "Request failed",
        error: "Unable to call local test endpoint.",
        returnedId: null,
        data: null,
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="animate-panel space-y-6">
      <PageHeader
        title="API Settings"
        description="Configure your external restaurant API URL and Bearer JWT token on the server."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-xl border border-black/[0.08] bg-white p-5 lg:col-span-2"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-[13px] font-medium text-[#171717]">
                API Base URL
              </label>
              <input
                type="url"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="https://api-test.everestmaya.com"
                required
                className="h-10 w-full rounded-lg border border-black/[0.12] bg-white px-3 font-mono text-[13px] text-[#171717] outline-none transition-colors focus:border-[#171717]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-[#171717]">
                Environment name
              </label>
              <input
                type="text"
                value={environment}
                onChange={(e) => setEnvironment(e.target.value)}
                placeholder="Staging"
                className="h-10 w-full rounded-lg border border-black/[0.12] bg-white px-3 text-[13px] text-[#171717] outline-none transition-colors focus:border-[#171717]"
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label className="text-[13px] font-medium text-[#171717]">
                JWT Token (Bearer)
              </label>
              {settings?.hasToken && (
                <span className="font-mono text-[11px] text-[#15803d]">
                  Stored: {settings.tokenPreview} ({settings.tokenSource})
                </span>
              )}
            </div>
            <textarea
              rows={3}
              value={jwtToken}
              onChange={(e) => setJwtToken(e.target.value)}
              placeholder={
                settings?.hasToken
                  ? "Leave blank to keep existing server token, or paste a new JWT to replace it"
                  : "Paste your JWT token here (raw token, or with Bearer / JWT prefix)"
              }
              className="w-full rounded-lg border border-black/[0.12] bg-white p-3 font-mono text-[12px] text-[#171717] outline-none transition-colors focus:border-[#171717]"
            />
            <p className="mt-1.5 text-[12px] text-[#737373]">
              Saved only in server-side file storage (`.data/config.json` with mode 0600, gitignored). Never exposed to browser JavaScript or logged.
            </p>
            {settings?.hasToken && (
              <div
                className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-[12px] ${
                  settings.tokenIsExpired
                    ? "border-[#dc2626]/20 bg-[#dc2626]/5 text-[#dc2626]"
                    : settings.tokenDaysRemaining != null &&
                        settings.tokenDaysRemaining <= 7
                      ? "border-[#b45309]/20 bg-[#fef3c7]/50 text-[#92400e]"
                      : "border-black/[0.08] bg-[#fafafa] text-[#525252]"
                }`}
              >
                <span>
                  {settings.tokenExpiresAt
                    ? `Expires: ${new Date(settings.tokenExpiresAt).toLocaleString("en-US", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}`
                    : "Expiry date: No exp claim found in token"}
                </span>
                {settings.tokenDaysRemaining != null && (
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums ${
                      settings.tokenIsExpired
                        ? "bg-[#dc2626]/10 text-[#dc2626]"
                        : settings.tokenDaysRemaining <= 7
                          ? "bg-[#b45309]/15 text-[#92400e]"
                          : "bg-[#16a34a]/10 text-[#15803d]"
                    }`}
                  >
                    {settings.tokenIsExpired
                      ? "Expired"
                      : settings.tokenDaysRemaining === 1
                        ? "1 day remaining"
                        : `${settings.tokenDaysRemaining} days remaining`}
                  </span>
                )}
              </div>
            )}
          </div>

          {notice && (
            <div
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-[13px] ${
                notice.type === "ok"
                  ? "border-[#16a34a]/20 bg-[#16a34a]/5 text-[#15803d]"
                  : "border-[#dc2626]/20 bg-[#dc2626]/5 text-[#dc2626]"
              }`}
            >
              {notice.type === "ok" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              )}
              <span>{notice.text}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#171717] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#2a2a2a] disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" strokeWidth={1.5} />
              {saving ? "Saving..." : "Save settings"}
            </button>

            <button
              type="button"
              onClick={handleTest}
              disabled={testing}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-black/[0.12] bg-white px-4 text-[13px] font-medium text-[#171717] transition-colors hover:bg-[#f4f4f5] disabled:opacity-60"
            >
              <PlugZap className="h-3.5 w-3.5" strokeWidth={1.5} />
              {testing ? "Testing..." : "Test connection"}
            </button>

            {settings?.hasToken && settings.tokenSource === "file" && (
              <button
                type="button"
                onClick={handleClearToken}
                disabled={saving}
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#dc2626]/20 bg-white px-3.5 text-[13px] font-medium text-[#dc2626] transition-colors hover:bg-[#dc2626]/5 disabled:opacity-60"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                Clear token
              </button>
            )}
          </div>
        </form>

        <div className="space-y-4 rounded-xl border border-black/[0.08] bg-white p-5">
          <div className="flex items-center gap-2 text-[14px] font-medium text-[#171717]">
            <Shield className="h-4 w-4 text-[#525252]" strokeWidth={1.5} />
            Security notes
          </div>
          <ul className="space-y-2.5 text-[13px] text-[#525252]">
            <li>
              All external API calls go through Next.js Route Handlers under{" "}
              <code className="rounded bg-[#f4f4f5] px-1 py-0.5 font-mono text-[11px] text-[#171717]">
                /api/menu/*
              </code>
              .
            </li>
            <li>
              You can also configure environment variables{" "}
              <code className="rounded bg-[#f4f4f5] px-1 py-0.5 font-mono text-[11px] text-[#171717]">
                MENU_API_BASE_URL
              </code>{" "}
              and{" "}
              <code className="rounded bg-[#f4f4f5] px-1 py-0.5 font-mono text-[11px] text-[#171717]">
                MENU_API_TOKEN
              </code>{" "}
              instead of saving a token to disk.
            </li>
            <li>
              Tokens are never sent to localStorage, sessionStorage, client props, or history logs.
            </li>
          </ul>
        </div>
      </div>

      {testResult && (
        <div className="space-y-3">
          <div
            className={`flex items-center gap-2 rounded-lg border px-4 py-3 text-[13px] ${
              testResult.ok
                ? "border-[#16a34a]/20 bg-[#16a34a]/5 text-[#15803d]"
                : "border-[#dc2626]/20 bg-[#dc2626]/5 text-[#dc2626]"
            }`}
          >
            {testResult.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            )}
            <span>
              {testResult.ok
                ? `Connection succeeded (${testResult.durationMs}ms).`
                : testResult.error || testResult.message}
            </span>
          </div>
          <JsonViewer
            data={testResult.data}
            title={`GET ${testResult.endpoint}`}
            httpStatus={testResult.httpStatus}
            durationMs={testResult.durationMs}
          />
        </div>
      )}
    </div>
  );
}
