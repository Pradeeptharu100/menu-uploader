"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  RefreshCw,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Settings,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/json-viewer";
import { ResponseDrawer } from "@/components/response-drawer";
import { formatDateTime } from "@/lib/resources";
import type { DashboardSummary, HistoryEntry } from "@/lib/types";

export default function DashboardPage() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedHistory, setSelectedHistory] = useState<HistoryEntry | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      const json = (await res.json()) as DashboardSummary;
      setData(json);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadDashboard();
    }, 0);
    return () => clearTimeout(id);
  }, [loadDashboard]);

  const statCards = [
    {
      label: "Menu categories",
      value: data?.counts.categories,
      href: "/categories",
      error: data?.errors.categories,
      hint: "GET /menu/categories/",
    },
    {
      label: "Food items",
      value: data?.counts.items,
      href: "/items",
      error: data?.errors.items,
      hint: "GET /menu/items/",
    },
    {
      label: "Addon categories",
      value: data?.counts.addonCategories,
      href: "/addon-categories",
      error: data?.errors.addonCategories,
      hint: "GET /menu/addon-categories/",
    },
    {
      label: "Addon options",
      value: data?.counts.addonOptionsObserved,
      href: "/addons",
      hint:
        data?.counts.addonOptionsObserved != null
          ? "Observed in nested API payloads"
          : "No standalone GET endpoint",
    },
    {
      label: "Published items",
      value: data?.counts.publishedItems,
      href: "/publish",
      error: data?.errors.publishedItems,
      hint: "GET /menu/item-location/",
    },
  ];

  const workflows = [
    {
      step: "1",
      title: "Menu Categories",
      endpoint: "POST /menu/categories/",
      href: "/categories",
      detail: "Create categories in bulk and capture returned IDs",
    },
    {
      step: "2",
      title: "Food Items",
      endpoint: "POST /menu/items/",
      href: "/items",
      detail: "Multipart upload with optional image per item",
    },
    {
      step: "3",
      title: "Addon Categories",
      endpoint: "POST /menu/addon-categories/",
      href: "/addon-categories",
      detail: "Define single or multiple selection modifier groups",
    },
    {
      step: "4",
      title: "Addon Options",
      endpoint: "POST /menu/addons/",
      href: "/addons",
      detail: "Attach option titles and prices to addon category IDs",
    },
    {
      step: "5",
      title: "Publish Menu Items",
      endpoint: "POST /menu/item-location/",
      href: "/publish",
      detail: "Publish items with price, availability, and addon groups",
    },
  ];

  return (
    <div className="animate-panel space-y-6">
      <PageHeader
        title="Dashboard"
        description="Live counts from your restaurant REST API and recent bulk operations."
        actions={
          <button
            type="button"
            onClick={loadDashboard}
            disabled={loading}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-black/[0.08] bg-white px-3 text-[13px] font-medium text-[#171717] transition-colors hover:bg-[#f4f4f5] disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              strokeWidth={1.5}
            />
            Refresh
          </button>
        }
      />

      {/* Connection banner */}
      <div className="flex flex-col gap-3 rounded-xl border border-black/[0.08] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          {data?.connectionStatus === "connected" ? (
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-[#16a34a]"
              strokeWidth={1.5}
            />
          ) : (
            <AlertCircle
              className={`mt-0.5 h-5 w-5 shrink-0 ${
                data?.connectionStatus === "error"
                  ? "text-[#dc2626]"
                  : "text-[#b45309]"
              }`}
              strokeWidth={1.5}
            />
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[14px] font-medium text-[#171717]">
                {loading
                  ? "Checking API connection..."
                  : data?.connectionStatus === "connected"
                    ? `Connected to ${data.environment}`
                    : data?.connectionStatus === "error"
                      ? "API connection error"
                      : "API credentials required"}
              </span>
              {data?.baseUrl && (
                <span className="rounded bg-[#f4f4f5] px-1.5 py-0.5 font-mono text-[11px] text-[#525252]">
                  {data.baseUrl}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[13px] text-[#737373]">
              {loading
                ? "Fetching live record counts through server-side Next.js route handlers."
                : data?.connectionMessage || "Unable to reach dashboard endpoint."}
            </p>
          </div>
        </div>
        <Link
          href="/settings"
          className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#171717] px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-[#2a2a2a]"
        >
          <Settings className="h-3.5 w-3.5" strokeWidth={1.5} />
          API Settings
        </Link>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {statCards.map((card) => (
          <Link
            key={card.label}
            href={card.href}
            className="flex flex-col justify-between rounded-xl border border-black/[0.08] bg-white p-4 transition-colors hover:border-black/[0.16]"
          >
            <span className="text-[13px] text-[#525252]">{card.label}</span>
            <div className="mt-3 text-[28px] font-medium leading-none tracking-[-0.02em] text-[#171717] tabular-nums">
              {loading ? "…" : card.value != null ? card.value : "—"}
            </div>
            <span
              className={`mt-2 truncate font-mono text-[11px] ${
                card.error ? "text-[#dc2626]" : "text-[#737373]"
              }`}
              title={card.error || card.hint}
            >
              {card.error ? "Fetch failed" : card.hint}
            </span>
          </Link>
        ))}
      </div>

      {/* Two-column layout: Recent Activity + Workflow order */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 overflow-hidden rounded-xl border border-black/[0.08] bg-white">
          <div className="flex items-center justify-between border-b border-black/[0.08] px-4 py-3">
            <h2 className="text-[14px] font-medium text-[#171717]">
              Recent import activity
            </h2>
            <Link
              href="/history"
              className="inline-flex items-center gap-1 text-[12px] text-[#525252] hover:text-[#171717]"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
          </div>
          {!data?.recentHistory || data.recentHistory.length === 0 ? (
            <div className="px-4 py-10 text-center text-[13px] text-[#737373]">
              No bulk import operations recorded yet. Open any section to paste JSON and start creating records.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-black/[0.06] bg-[#fafafa] text-[12px] text-[#737373]">
                    <th className="px-4 py-2 font-normal">Record</th>
                    <th className="px-4 py-2 font-normal">Endpoint</th>
                    <th className="px-4 py-2 font-normal">Status</th>
                    <th className="px-4 py-2 font-normal">ID</th>
                    <th className="px-4 py-2 font-normal text-right">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentHistory.map((entry) => (
                    <tr
                      key={entry.id}
                      onClick={() => setSelectedHistory(entry)}
                      className="cursor-pointer border-b border-black/[0.04] last:border-0 hover:bg-[#fafafa]"
                    >
                      <td className="max-w-[200px] truncate px-4 py-2.5 font-medium text-[#171717]">
                        {entry.recordTitle}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-[#525252]">
                        {entry.operation} {entry.endpoint}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge
                          status={entry.status}
                          httpStatus={entry.httpStatus}
                        />
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[12px] text-[#525252] tabular-nums">
                        {entry.returnedId != null ? String(entry.returnedId) : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-right text-[12px] text-[#737373] tabular-nums">
                        {formatDateTime(entry.timestamp)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="overflow-hidden rounded-xl border border-black/[0.08] bg-white">
          <div className="border-b border-black/[0.08] px-4 py-3">
            <h2 className="text-[14px] font-medium text-[#171717]">
              ID mapping order
            </h2>
          </div>
          <div className="divide-y divide-black/[0.06]">
            {workflows.map((wf) => (
              <Link
                key={wf.href}
                href={wf.href}
                className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-[#fafafa]"
              >
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#f4f4f5] font-mono text-[11px] font-medium text-[#525252]">
                  {wf.step}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-medium text-[#171717]">
                    {wf.title}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-[#737373]">
                    {wf.endpoint}
                  </div>
                  <p className="mt-1 text-[12px] text-[#525252]">{wf.detail}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>

      <ResponseDrawer
        open={Boolean(selectedHistory)}
        onClose={() => setSelectedHistory(null)}
        title={selectedHistory?.recordTitle || "Operation details"}
        subtitle={
          selectedHistory
            ? `${selectedHistory.operation} ${selectedHistory.endpoint}`
            : undefined
        }
        httpStatus={selectedHistory?.httpStatus}
        status={selectedHistory?.status}
        returnedId={selectedHistory?.returnedId}
        message={selectedHistory?.message}
        error={selectedHistory?.error}
        durationMs={selectedHistory?.durationMs}
        data={selectedHistory?.responseBody}
      />
    </div>
  );
}
