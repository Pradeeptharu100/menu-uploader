"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

interface JsonViewerProps {
  data: unknown;
  title?: string;
  httpStatus?: number | null;
  durationMs?: number;
  maxHeightClass?: string;
}

export function StatusBadge({
  status,
  httpStatus,
}: {
  status?: "success" | "failed" | "skipped" | "pending" | "running" | "uncertain";
  httpStatus?: number | null;
}) {
  if (httpStatus != null) {
    const isOk = httpStatus >= 200 && httpStatus < 300;
    const isWarn = httpStatus >= 400 && httpStatus < 500;
    return (
      <span
        className={`inline-flex items-center rounded px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums ${
          isOk
            ? "bg-[#16a34a]/10 text-[#15803d]"
            : isWarn
              ? "bg-[#b45309]/10 text-[#b45309]"
              : "bg-[#dc2626]/10 text-[#dc2626]"
        }`}
      >
        HTTP {httpStatus}
      </span>
    );
  }
  if (!status) return null;
  const styles: Record<string, string> = {
    success: "bg-[#16a34a]/10 text-[#15803d]",
    failed: "bg-[#dc2626]/10 text-[#dc2626]",
    uncertain: "bg-[#b45309]/10 text-[#b45309]",
    skipped: "bg-[#f4f4f5] text-[#525252]",
    pending: "bg-[#f4f4f5] text-[#737373]",
    running: "bg-[#171717]/10 text-[#171717]",
  };
  const labels: Record<string, string> = {
    success: "Success",
    failed: "Failed",
    uncertain: "Uncertain",
    skipped: "Skipped",
    pending: "Pending",
    running: "Running",
  };
  return (
    <span
      className={`inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-medium ${styles[status] || styles.pending}`}
    >
      {labels[status] || status}
    </span>
  );
}

export function JsonViewer({
  data,
  title,
  httpStatus,
  durationMs,
  maxHeightClass = "max-h-[420px]",
}: JsonViewerProps) {
  const [copied, setCopied] = useState(false);

  const formatted = (() => {
    if (data === undefined) return "undefined";
    if (typeof data === "string") {
      try {
        return JSON.stringify(JSON.parse(data), null, 2);
      } catch {
        return data;
      }
    }
    try {
      return JSON.stringify(data, null, 2);
    } catch {
      return String(data);
    }
  })();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatted);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard may be unavailable in non-secure contexts
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-black/[0.08] bg-[#ffffff]">
      <div className="flex items-center justify-between gap-2 border-b border-black/[0.08] bg-[#fafafa] px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          {title && (
            <span className="truncate text-[12px] font-medium text-[#525252]">
              {title}
            </span>
          )}
          {httpStatus !== undefined && <StatusBadge httpStatus={httpStatus} />}
          {durationMs !== undefined && (
            <span className="font-mono text-[11px] text-[#737373] tabular-nums">
              {durationMs}ms
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex h-7 items-center gap-1.5 rounded-md border border-black/[0.08] bg-[#ffffff] px-2 text-[12px] text-[#525252] transition-colors hover:bg-[#f4f4f5] hover:text-[#171717]"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#16a34a]" strokeWidth={1.5} />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
              Copy JSON
            </>
          )}
        </button>
      </div>
      <pre
        className={`overflow-auto p-3.5 font-mono text-[12px] leading-5 text-[#171717] ${maxHeightClass}`}
      >
        {formatted}
      </pre>
    </div>
  );
}
