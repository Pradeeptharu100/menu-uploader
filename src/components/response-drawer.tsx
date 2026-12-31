"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { JsonViewer, StatusBadge } from "@/components/json-viewer";

interface ResponseDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  httpStatus?: number | null;
  status?: "success" | "failed" | "skipped" | "pending" | "running" | "uncertain";
  returnedId?: string | number | null;
  message?: string | null;
  error?: string | null;
  durationMs?: number;
  data: unknown;
  loading?: boolean;
  isPublishedDetail?: boolean;
}

function PublishedDetailSummary({ data }: { data: Record<string, unknown> }) {
  const item =
    data.item && typeof data.item === "object"
      ? (data.item as Record<string, unknown>)
      : null;
  const location =
    data.location && typeof data.location === "object"
      ? (data.location as Record<string, unknown>)
      : null;
  const categories = Array.isArray(item?.item_categories)
    ? (item.item_categories as Record<string, unknown>[])
    : Array.isArray(data.item_categories)
      ? (data.item_categories as Record<string, unknown>[])
      : [];
  const addonCategories = Array.isArray(data.addon_categories)
    ? (data.addon_categories as Record<string, unknown>[])
    : [];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 rounded-xl border border-black/[0.08] bg-[#fafafa] p-4 sm:grid-cols-3">
        <div>
          <p className="text-[11px] text-[#737373]">Item-location ID</p>
          <p className="mt-0.5 font-mono text-[13px] font-medium text-[#171717] tabular-nums">
            {String(data.id ?? "—")}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-[#737373]">Food item ID</p>
          <p className="mt-0.5 font-mono text-[13px] font-medium text-[#171717] tabular-nums">
            {String(item?.id ?? data.item_id ?? "—")}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-[#737373]">Price</p>
          <p className="mt-0.5 font-mono text-[13px] font-medium text-[#171717] tabular-nums">
            {data.price != null ? `$${String(data.price)}` : "—"}
          </p>
        </div>
        <div className="col-span-2 sm:col-span-3">
          <p className="text-[11px] text-[#737373]">Description</p>
          <p className="mt-0.5 text-[13px] text-[#525252]">
            {typeof data.description === "string" && data.description.trim()
              ? data.description
              : "No description"}
          </p>
        </div>
        {categories.length > 0 && (
          <div className="col-span-2 sm:col-span-3">
            <p className="text-[11px] text-[#737373]">Categories</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {categories.map((cat, idx) => (
                <span
                  key={String(cat.id ?? idx)}
                  className="inline-flex items-center gap-1 rounded-md border border-black/[0.08] bg-white px-2 py-0.5 text-[12px] text-[#171717]"
                >
                  <span className="font-mono text-[11px] text-[#737373]">
                    #{String(cat.id ?? "?")}
                  </span>
                  {String(cat.title ?? "Untitled")}
                </span>
              ))}
            </div>
          </div>
        )}
        {location && (
          <div className="col-span-2 sm:col-span-3 border-t border-black/[0.06] pt-2.5">
            <p className="text-[11px] text-[#737373]">Location</p>
            <p className="mt-0.5 text-[13px] font-medium text-[#171717]">
              {String(location.name ?? `Location #${String(location.id ?? "")}`)}
              {location.address ? ` — ${String(location.address)}` : ""}
            </p>
            <p className="text-[12px] text-[#737373]">
              {[
                location.timezone ? `Timezone: ${String(location.timezone)}` : null,
                location.tax != null ? `Tax: ${String(location.tax)}%` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        )}
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <h4 className="text-[13px] font-medium text-[#171717]">
            Addon categories ({addonCategories.length})
          </h4>
        </div>
        {addonCategories.length === 0 ? (
          <p className="rounded-lg border border-black/[0.08] bg-[#fafafa] px-3 py-2.5 text-[13px] text-[#737373]">
            No addon categories assigned to this published item.
          </p>
        ) : (
          <div className="space-y-3">
            {addonCategories.map((ac, idx) => {
              const options = Array.isArray(ac.addons)
                ? (ac.addons as Record<string, unknown>[])
                : [];
              return (
                <div
                  key={String(ac.id ?? idx)}
                  className="overflow-hidden rounded-xl border border-black/[0.08] bg-white"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.06] bg-[#fafafa] px-3.5 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-[#737373]">
                        #{String(ac.id ?? "?")}
                      </span>
                      <span className="text-[13px] font-medium text-[#171717]">
                        {String(ac.title ?? "Untitled")}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[11px] text-[#525252]">
                      <span>{String(ac.select_type ?? "—")}</span>
                      <span>min {String(ac.minimum_requirements ?? 0)}</span>
                      <span>max {String(ac.maximum_order ?? 0)}</span>
                    </div>
                  </div>
                  {options.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[12px]">
                        <thead>
                          <tr className="border-b border-black/[0.06] text-[#737373]">
                            <th className="px-3.5 py-1.5 font-normal">ID</th>
                            <th className="px-3.5 py-1.5 font-normal">Option</th>
                            <th className="px-3.5 py-1.5 font-normal text-right">
                              Price
                            </th>
                            <th className="px-3.5 py-1.5 font-normal text-right">
                              Qty rule
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {options.map((opt, optIdx) => (
                            <tr
                              key={String(opt.id ?? optIdx)}
                              className="border-b border-black/[0.04] last:border-0"
                            >
                              <td className="px-3.5 py-1.5 font-mono text-[#737373] tabular-nums">
                                {String(opt.id ?? "—")}
                              </td>
                              <td className="px-3.5 py-1.5 text-[#171717]">
                                {String(opt.title ?? "Untitled")}
                              </td>
                              <td className="px-3.5 py-1.5 text-right font-mono text-[#171717] tabular-nums">
                                {opt.price != null ? `$${String(opt.price)}` : "—"}
                              </td>
                              <td className="px-3.5 py-1.5 text-right font-mono text-[#737373] tabular-nums">
                                {opt.quantity_option
                                  ? `${String(opt.min_quantity ?? 0)}–${String(opt.max_quantity ?? 0)}`
                                  : "Off"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="px-3.5 py-2 text-[12px] text-[#737373]">
                      No nested addon options returned in this payload.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export function ResponseDrawer({
  open,
  onClose,
  title,
  subtitle,
  httpStatus,
  status,
  returnedId,
  message,
  error,
  durationMs,
  data,
  loading,
  isPublishedDetail,
}: ResponseDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  const isObj = Boolean(data) && typeof data === "object" && !Array.isArray(data);

  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/25 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <div className="relative z-10 flex h-full w-full max-w-2xl flex-col border-l border-black/[0.08] bg-white shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-black/[0.08] px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate text-[16px] font-semibold text-[#171717]">
                {title}
              </h3>
              <StatusBadge status={status} httpStatus={httpStatus} />
              {returnedId != null && (
                <span className="inline-flex items-center rounded bg-[#f4f4f5] px-1.5 py-0.5 font-mono text-[11px] text-[#171717] tabular-nums">
                  ID: {String(returnedId)}
                </span>
              )}
            </div>
            {subtitle && (
              <p className="mt-1 truncate font-mono text-[12px] text-[#737373]">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#737373] hover:bg-[#f4f4f5] hover:text-[#171717]"
            aria-label="Close detail panel"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {loading ? (
            <div className="rounded-xl border border-black/[0.08] bg-[#fafafa] p-6 text-center text-[13px] text-[#737373]">
              Fetching response from API...
            </div>
          ) : (
            <>
              {(message || error) && (
                <div
                  className={`rounded-lg border px-3.5 py-2.5 text-[13px] ${
                    error
                      ? "border-[#dc2626]/20 bg-[#dc2626]/5 text-[#b91c1c]"
                      : "border-black/[0.08] bg-[#fafafa] text-[#525252]"
                  }`}
                >
                  {error || message}
                </div>
              )}

              {isPublishedDetail && isObj && (
                <PublishedDetailSummary data={data as Record<string, unknown>} />
              )}

              <JsonViewer
                data={data}
                title="Raw API response"
                httpStatus={httpStatus}
                durationMs={durationMs}
                maxHeightClass="max-h-[520px]"
              />
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
