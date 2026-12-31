"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/json-viewer";
import { ResponseDrawer } from "@/components/response-drawer";
import { formatDateTime } from "@/lib/resources";
import type { HistoryEntry } from "@/lib/types";

export default function HistoryPage() {
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [resourceFilter, setResourceFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selected, setSelected] = useState<HistoryEntry | null>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        resource: resourceFilter,
        status: statusFilter,
        limit: "250",
      }).toString();
      const res = await fetch(`/api/history?${qs}`, { cache: "no-store" });
      const json = await res.json();
      setEntries(Array.isArray(json.entries) ? json.entries : []);
    } catch {
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, [resourceFilter, statusFilter]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadHistory();
    }, 0);
    return () => clearTimeout(id);
  }, [loadHistory]);

  const handleClear = async () => {
    if (!confirm("Clear all local operation history?")) return;
    await fetch("/api/history", { method: "DELETE" });
    setEntries([]);
  };

  return (
    <div className="animate-panel space-y-5">
      <PageHeader
        title="Import History"
        description="Local log of POST operations and API responses. JWT tokens are never stored."
        actions={
          <>
            <button
              type="button"
              onClick={loadHistory}
              disabled={loading}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-black/[0.08] bg-white px-3 text-[13px] font-medium text-[#171717] hover:bg-[#f4f4f5]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                strokeWidth={1.5}
              />
              Refresh
            </button>
            <button
              type="button"
              onClick={handleClear}
              disabled={entries.length === 0}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-black/[0.08] bg-white px-3 text-[13px] font-medium text-[#dc2626] hover:bg-[#dc2626]/5 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              Clear log
            </button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2.5">
        <select
          value={resourceFilter}
          onChange={(e) => setResourceFilter(e.target.value)}
          className="h-9 rounded-lg border border-black/[0.08] bg-white px-3 text-[13px] text-[#171717] outline-none"
        >
          <option value="all">All resources</option>
          <option value="categories">Menu Categories</option>
          <option value="items">Food Items</option>
          <option value="addon-categories">Addon Categories</option>
          <option value="addons">Addon Options</option>
          <option value="item-location">Publish Menu Items</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 rounded-lg border border-black/[0.08] bg-white px-3 text-[13px] text-[#171717] outline-none"
        >
          <option value="all">All statuses</option>
          <option value="success">Success</option>
          <option value="failed">Failed</option>
          <option value="uncertain">Uncertain / timeout</option>
        </select>

        <span className="ml-auto font-mono text-[12px] text-[#737373] tabular-nums">
          {entries.length} entries
        </span>
      </div>

      <div className="overflow-hidden rounded-xl border border-black/[0.08] bg-white">
        {loading ? (
          <div className="px-4 py-12 text-center text-[13px] text-[#737373]">
            Loading history...
          </div>
        ) : entries.length === 0 ? (
          <div className="px-4 py-12 text-center text-[13px] text-[#737373]">
            No matching operations found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-black/[0.06] bg-[#fafafa] text-[12px] text-[#737373]">
                  <th className="px-4 py-2.5 font-normal">Record</th>
                  <th className="px-4 py-2.5 font-normal">Endpoint</th>
                  <th className="px-4 py-2.5 font-normal">Status</th>
                  <th className="px-4 py-2.5 font-normal">HTTP</th>
                  <th className="px-4 py-2.5 font-normal">Returned ID</th>
                  <th className="px-4 py-2.5 font-normal">Error / message</th>
                  <th className="px-4 py-2.5 font-normal text-right">Time</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr
                    key={entry.id}
                    onClick={() => setSelected(entry)}
                    className="cursor-pointer border-b border-black/[0.04] last:border-0 hover:bg-[#fafafa]"
                  >
                    <td className="max-w-[200px] truncate px-4 py-2.5 font-medium text-[#171717]">
                      {entry.recordTitle}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-[#525252]">
                      {entry.operation} {entry.endpoint}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusBadge status={entry.status} />
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusBadge httpStatus={entry.httpStatus} />
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[12px] text-[#171717] tabular-nums">
                      {entry.returnedId != null ? String(entry.returnedId) : "—"}
                    </td>
                    <td className="max-w-[260px] truncate px-4 py-2.5 text-[12px] text-[#525252]">
                      {entry.error || entry.message}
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

      <ResponseDrawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.recordTitle || "Operation"}
        subtitle={
          selected ? `${selected.operation} ${selected.endpoint}` : undefined
        }
        httpStatus={selected?.httpStatus}
        status={selected?.status}
        returnedId={selected?.returnedId}
        message={selected?.message}
        error={selected?.error}
        durationMs={selected?.durationMs}
        data={selected?.responseBody}
      />
    </div>
  );
}
