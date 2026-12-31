"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Plus,
  Pencil,
  Trash2,
  Eye,
  RefreshCw,
  Search,
  Upload,
  X,
} from "lucide-react";
import { JsonViewer } from "@/components/json-viewer";
import { ResponseDrawer } from "@/components/response-drawer";
import { ExistingEditModal } from "@/components/patch-modals";
import { useConfirmDialog } from "@/components/confirm-dialog";
import type { ProxyApiResponse } from "@/lib/types";

interface AddonOption {
  id: number | string;
  title?: string;
  price?: string | number;
  description?: string;
  image?: string | null;
  quantity_option?: boolean;
  min_quantity?: number;
  max_quantity?: number;
  addon_category?: number | string;
  [key: string]: unknown;
}

interface AddonCategory {
  id: number | string;
  title?: string;
  select_type?: string;
  minimum_requirements?: number;
  maximum_order?: number;
  addons?: AddonOption[];
  [key: string]: unknown;
}

interface AddAddonModalProps {
  category: AddonCategory;
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onCreate: (payload: Record<string, unknown>, imageFile: File | null) => void;
}

function AddAddonModal({
  category,
  saving,
  error,
  onClose,
  onCreate,
}: AddAddonModalProps) {
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("0");
  const [description, setDescription] = useState("");
  const [quantityOption, setQuantityOption] = useState(false);
  const [minQuantity, setMinQuantity] = useState(0);
  const [maxQuantity, setMaxQuantity] = useState(0);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setLocalError("Title is required.");
      return;
    }
    if (price === "" || Number.isNaN(Number(price)) || Number(price) < 0) {
      setLocalError("Enter a valid price.");
      return;
    }
    setLocalError(null);
    const payload: Record<string, unknown> = {
      title: title.trim(),
      price: String(price),
      description,
      addon_category: Number(category.id),
      quantity_option: quantityOption,
    };
    if (quantityOption) {
      payload.min_quantity = Number(minQuantity || 0);
      payload.max_quantity = Number(maxQuantity || 0);
    }
    onCreate(payload, imageFile);
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/25 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <form
        onSubmit={handleSubmit}
        className="relative z-10 flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-xl border border-black/[0.08] bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-black/[0.08] px-4 py-3">
          <div>
            <h3 className="text-[14px] font-medium text-[#171717]">
              Add addon option
            </h3>
            <p className="mt-0.5 text-[12px] text-[#737373]">
              Inside{" "}
              <span className="font-medium text-[#171717]">
                {category.title || `Category #${category.id}`}
              </span>{" "}
              <span className="font-mono">(#{String(category.id)})</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-[#737373] hover:bg-[#f4f4f5] hover:text-[#171717]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="mb-1 block font-mono text-[12px] text-[#525252]">
                title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Chicken"
                autoFocus
                className="h-9 w-full rounded-lg border border-black/[0.12] bg-white px-3 text-[13px] text-[#171717] outline-none focus:border-[#171717]"
              />
            </div>
            <div>
              <label className="mb-1 block font-mono text-[12px] text-[#525252]">
                price
              </label>
              <input
                type="number"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="h-9 w-full rounded-lg border border-black/[0.12] bg-white px-3 font-mono text-[13px] text-[#171717] outline-none focus:border-[#171717]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-mono text-[12px] text-[#525252]">
              description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional description"
              className="w-full rounded-lg border border-black/[0.12] bg-white px-3 py-2 text-[13px] text-[#171717] outline-none focus:border-[#171717]"
            />
          </div>

          <div className="flex items-center justify-between gap-3 rounded-lg border border-black/[0.08] bg-[#fafafa] px-3 py-2.5">
            <div>
              <div className="font-mono text-[12px] font-medium text-[#171717]">
                quantity_option
              </div>
              <div className="text-[11px] text-[#737373]">
                {quantityOption ? "Enabled (true)" : "Disabled (false)"}
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={quantityOption}
              onClick={() => setQuantityOption((v) => !v)}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                quantityOption ? "bg-[#171717]" : "bg-[#d4d4d8]"
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                  quantityOption ? "translate-x-[18px]" : "translate-x-[3px]"
                }`}
              />
            </button>
          </div>

          {quantityOption && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-mono text-[12px] text-[#525252]">
                  min_quantity
                </label>
                <input
                  type="number"
                  value={minQuantity}
                  onChange={(e) => setMinQuantity(Number(e.target.value || 0))}
                  className="h-9 w-full rounded-lg border border-black/[0.12] bg-white px-3 font-mono text-[13px] text-[#171717] outline-none focus:border-[#171717]"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[12px] text-[#525252]">
                  max_quantity
                </label>
                <input
                  type="number"
                  value={maxQuantity}
                  onChange={(e) => setMaxQuantity(Number(e.target.value || 0))}
                  className="h-9 w-full rounded-lg border border-black/[0.12] bg-white px-3 font-mono text-[13px] text-[#171717] outline-none focus:border-[#171717]"
                />
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block font-mono text-[12px] text-[#525252]">
              image (optional)
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-black/[0.12] bg-white px-3 py-2 text-[12px] text-[#525252] hover:bg-[#f4f4f5]">
              <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>{imageFile ? imageFile.name : "Choose image file"}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          {(localError || error) && (
            <p className="text-[12px] text-[#dc2626]">{localError || error}</p>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-black/[0.08] bg-[#fafafa] px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="h-9 rounded-lg border border-black/[0.08] bg-white px-3 text-[13px] text-[#525252] hover:bg-[#f4f4f5]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="h-9 rounded-lg bg-[#171717] px-3.5 text-[13px] font-medium text-white hover:bg-[#2a2a2a] disabled:opacity-60"
          >
            {saving ? "Creating..." : "Create addon"}
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
}

export function AddonsGroupedView({
  onCountChange,
}: {
  onCountChange?: (totalOptions: number) => void;
}) {
  const [categories, setCategories] = useState<AddonCategory[]>([]);
  const [rawResponse, setRawResponse] = useState<ProxyApiResponse | null>(null);
  const [showRaw, setShowRaw] = useState(false);
  const [loading, setLoading] = useState(false);
  const requestVersion = useRef(0);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("asc");
  const [selectedCatId, setSelectedCatId] = useState("");

  // Modals / drawer state
  const [addTarget, setAddTarget] = useState<AddonCategory | null>(null);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [editTarget, setEditTarget] = useState<AddonOption | null>(null);
  const [patching, setPatching] = useState(false);
  const [patchError, setPatchError] = useState<string | null>(null);

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deletingCategoryId, setDeletingCategoryId] = useState<string | null>(null);
  const { confirm, dialog } = useConfirmDialog();
  const [drawerData, setDrawerData] = useState<{
    open: boolean;
    title: string;
    subtitle?: string;
    httpStatus?: number | null;
    returnedId?: string | number | null;
    data: unknown;
  }>({ open: false, title: "", data: null });

  const loadCategories = useCallback(async (silent = false) => {
    const version = ++requestVersion.current;
    if (!silent) setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        sort,
        offset: "0",
        limit: "100",
      }).toString();
      const res = await fetch(`/api/menu/addon-categories?${qs}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as ProxyApiResponse;
      if (version !== requestVersion.current) return;
      setRawResponse(json);
      if (!json.ok) {
        setError(json.error || json.message);
        if (!silent) setCategories([]);
      } else {
        const body = json.data as { results?: AddonCategory[] } | AddonCategory[];
        const list = Array.isArray(body)
          ? body
          : Array.isArray(body?.results)
            ? body.results
            : [];
        setCategories(list);
      }
    } catch {
      if (version === requestVersion.current) setError("Network error while fetching addon categories.");
    } finally {
      if (version === requestVersion.current) setLoading(false);
    }
  }, [sort]);

  useEffect(() => {
    onCountChange?.(categories.reduce((sum, cat) => sum + (cat.addons?.length ?? 0), 0));
  }, [categories, onCountChange]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadCategories();
    }, 0);
    return () => clearTimeout(id);
  }, [loadCategories]);

  const filteredCategories = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return categories
      .filter((cat) =>
        selectedCatId ? String(cat.id) === selectedCatId : true
      )
      .map((cat) => {
        if (!needle) return cat;
        const catMatches = (cat.title || "").toLowerCase().includes(needle);
        const addons = Array.isArray(cat.addons) ? cat.addons : [];
        const matchedAddons = catMatches
          ? addons
          : addons.filter((opt) =>
              (opt.title || "").toLowerCase().includes(needle)
            );
        if (!catMatches && matchedAddons.length === 0) return null;
        return { ...cat, addons: matchedAddons };
      })
      .filter((c): c is AddonCategory => c !== null);
  }, [categories, query, selectedCatId]);

  const handleCreateAddon = async (
    payload: Record<string, unknown>,
    imageFile: File | null
  ) => {
    setCreating(true);
    setCreateError(null);
    try {
      let res: Response;
      if (imageFile) {
        const fd = new FormData();
        fd.append("record", JSON.stringify(payload));
        fd.append("image", imageFile, imageFile.name);
        res = await fetch("/api/menu/addons", { method: "POST", body: fd });
      } else {
        res = await fetch("/api/menu/addons", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }
      const json = (await res.json()) as ProxyApiResponse;
      if (!json.ok) {
        setCreateError(json.error || json.message || "Failed to create addon.");
      } else {
        setAddTarget(null);
        const data = json.data && typeof json.data === "object"
          ? json.data as Record<string, unknown> : {};
        const id = data.id ?? json.returnedId;
        if (id != null && (typeof id === "string" || typeof id === "number")) {
          const categoryId = String(payload.addon_category);
          setCategories((prev) => prev.map((cat) => String(cat.id) === categoryId
            ? { ...cat, addons: [...(cat.addons ?? []), { ...payload, ...data, id } as AddonOption] }
            : cat));
        } else {
          void loadCategories(true);
        }
      }
    } catch {
      setCreateError("Network error creating addon.");
    } finally {
      setCreating(false);
    }
  };

  const handlePatchAddon = async (
    payload: Record<string, unknown>,
    imageFile: File | null
  ) => {
    if (!editTarget?.id) return;
    setPatching(true);
    setPatchError(null);
    try {
      let res: Response;
      if (imageFile) {
        const fd = new FormData();
        fd.append("record", JSON.stringify(payload));
        fd.append("image", imageFile, imageFile.name);
        res = await fetch(
          `/api/menu/addons/${encodeURIComponent(String(editTarget.id))}`,
          { method: "PATCH", body: fd }
        );
      } else {
        res = await fetch(
          `/api/menu/addons/${encodeURIComponent(String(editTarget.id))}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          }
        );
      }
      const json = (await res.json()) as ProxyApiResponse;
      if (!json.ok) {
        setPatchError(json.error || json.message || "Failed to update addon.");
      } else {
        setEditTarget(null);
        setCategories((prev) => prev.map((cat) => ({
          ...cat,
          addons: cat.addons?.map((opt) => String(opt.id) === String(editTarget.id)
            ? { ...opt, ...payload } as AddonOption : opt),
        })));
        void loadCategories(true);
      }
    } catch {
      setPatchError("Network error updating addon.");
    } finally {
      setPatching(false);
    }
  };

  const handleDeleteCategory = async (cat: AddonCategory) => {
    const title = cat.title || `Category #${cat.id}`;
    if (!(await confirm({
      title: "Delete addon category?",
      description: `Delete "${title}"? This cannot be undone.`,
    }))) return;
    setDeletingCategoryId(String(cat.id));
    try {
      const res = await fetch(
        `/api/menu/addon-categories/${encodeURIComponent(String(cat.id))}?title=${encodeURIComponent(title)}`,
        { method: "DELETE" }
      );
      const json = (await res.json()) as ProxyApiResponse;
      if (!json.ok) setError(json.error || json.message || "Failed to delete addon category.");
      else {
        setCategories((prev) => prev.filter((item) => String(item.id) !== String(cat.id)));
        void loadCategories(true);
      }
    } catch {
      setError("Network error deleting addon category.");
    } finally {
      setDeletingCategoryId(null);
    }
  };

  const handleDeleteAddon = async (opt: AddonOption, catTitle: string) => {
    const title = opt.title || `Addon #${opt.id}`;
    if (!(await confirm({
      title: "Delete addon option?",
      description: `Delete addon option "${title}" (#${opt.id}) from "${catTitle}"?`,
    }))) {
      return;
    }
    setDeletingId(String(opt.id));
    try {
      const res = await fetch(
        `/api/menu/addons/${encodeURIComponent(String(opt.id))}?title=${encodeURIComponent(title)}`,
        { method: "DELETE" }
      );
      const json = (await res.json()) as ProxyApiResponse;
      if (!json.ok) {
        setError(json.error || json.message || "Failed to delete addon.");
      } else {
        setCategories((prev) => prev.map((cat) => ({
          ...cat,
          addons: cat.addons?.filter((item) => String(item.id) !== String(opt.id)),
        })));
        void loadCategories(true);
      }
    } catch {
      setError("Network error deleting addon.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {dialog}
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#737373]"
            strokeWidth={1.5}
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search category or addon"
            className="h-9 w-full rounded-lg border border-black/[0.08] bg-white pr-3 pl-8 text-[13px] text-[#171717] outline-none focus:border-[#171717]"
          />
        </div>

        <select
          value={selectedCatId}
          onChange={(e) => setSelectedCatId(e.target.value)}
          className="h-9 max-w-[260px] rounded-lg border border-black/[0.08] bg-white px-3 text-[13px] text-[#171717] outline-none"
        >
          <option value="">All addon categories ({categories.length})</option>
          {categories.map((cat) => (
            <option key={String(cat.id)} value={String(cat.id)}>
              #{String(cat.id)} — {cat.title || "Untitled"} (
              {Array.isArray(cat.addons) ? cat.addons.length : 0})
            </option>
          ))}
        </select>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="h-9 rounded-lg border border-black/[0.08] bg-white px-3 text-[13px] text-[#171717] outline-none"
        >
          <option value="asc">Sort: Ascending</option>
          <option value="desc">Sort: Descending</option>
        </select>

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowRaw((v) => !v)}
            className="inline-flex h-9 items-center rounded-lg border border-black/[0.08] bg-white px-3 text-[13px] text-[#525252] hover:bg-[#f4f4f5] hover:text-[#171717]"
          >
            {showRaw ? "Hide raw JSON" : "Raw JSON"}
          </button>
          <button
            type="button"
            onClick={() => void loadCategories()}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-black/[0.08] bg-white px-3 text-[13px] font-medium text-[#171717] hover:bg-[#f4f4f5] disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              strokeWidth={1.5}
            />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#dc2626]/20 bg-[#dc2626]/5 px-4 py-3 text-[13px] text-[#b91c1c]">
          {error}
        </div>
      )}

      {showRaw && rawResponse && (
        <JsonViewer
          data={rawResponse.data}
          title={`GET ${rawResponse.endpoint}`}
          httpStatus={rawResponse.httpStatus}
          durationMs={rawResponse.durationMs}
          maxHeightClass="max-h-[360px]"
        />
      )}

      {loading ? (
        <div className="rounded-xl border border-black/[0.08] bg-white px-4 py-12 text-center text-[13px] text-[#737373]">
          Loading addon categories and options...
        </div>
      ) : filteredCategories.length === 0 ? (
        <div className="rounded-xl border border-black/[0.08] bg-white px-4 py-12 text-center text-[13px] text-[#737373]">
          No addon categories match your filter.
        </div>
      ) : (
        <div className="columns-1 gap-4 md:columns-2 xl:columns-3">
          {filteredCategories.map((cat) => {
            const addons = Array.isArray(cat.addons) ? cat.addons : [];
            return (
              <div
                key={String(cat.id)}
                className="mb-4 inline-block w-full break-inside-avoid overflow-hidden rounded-xl border border-stone-200 bg-white align-top"
              >
                <div className="flex items-start justify-between gap-2.5 border-b border-black bg-black px-3.5 py-2.5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11px] text-white/85">
                        #{String(cat.id)}
                      </span>
                      <h3 className="truncate text-[13px] font-semibold text-white">
                        {cat.title || "Untitled"}
                      </h3>
                      <span className="rounded bg-white/20 px-1.5 py-0.5 font-mono text-[10px] text-white tabular-nums">
                        {addons.length}
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-white/90">
                      Min {String(cat.minimum_requirements ?? 0)} · Max{" "}
                      {String(cat.maximum_order ?? 0)} ·{" "}
                      {String(cat.select_type ?? "—")}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setCreateError(null);
                      setAddTarget(cat);
                    }}
                    className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md bg-white px-2 text-[11px] font-medium text-red-800 transition-colors hover:bg-red-50"
                  >
                    <Plus className="h-3 w-3" strokeWidth={1.5} />
                    Add
                  </button>
                  <button
                    type="button"
                    disabled={deletingCategoryId === String(cat.id)}
                    onClick={() => handleDeleteCategory(cat)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-white/50 bg-white text-red-700 hover:bg-red-50 hover:text-red-800 disabled:opacity-50"
                    title="Delete category"
                    aria-label={`Delete category ${cat.title || cat.id}`}
                  >
                    <Trash2 className="h-3 w-3" strokeWidth={1.5} />
                  </button>
                  </div>
                </div>

                {/* Nested addon options */}
                {addons.length === 0 ? (
                  <div className="px-3.5 py-4 text-[12px] text-[#737373]">
                    No addon options yet.
                  </div>
                ) : (
                  <div className="divide-y divide-stone-100">
                    {addons.map((opt) => {
                      const isDel = deletingId === String(opt.id);
                      return (
                        <div
                          key={String(opt.id)}
                          className="flex items-center justify-between gap-2 px-3.5 py-2 hover:bg-stone-50"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-[13px] font-medium text-[#171717]">
                                {opt.title || "Untitled"}
                              </span>
                              <span className="shrink-0 font-mono text-[10px] text-[#a1a1aa]">
                                #{String(opt.id)}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 font-mono text-[11px] text-stone-600 tabular-nums">
                              <span>
                                {opt.price != null ? `$${String(opt.price)}` : "—"}
                              </span>
                              {opt.quantity_option && (
                                <span className="text-[#737373]">
                                  qty {String(opt.min_quantity ?? 0)}–
                                  {String(opt.max_quantity ?? 0)}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setPatchError(null);
                                setEditTarget(opt);
                              }}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-stone-200 bg-white text-stone-600 hover:bg-stone-100"
                              title="Edit"
                              aria-label="Edit addon"
                            >
                              <Pencil className="h-3 w-3" strokeWidth={1.5} />
                            </button>
                            <button
                              type="button"
                              disabled={isDel}
                              onClick={() =>
                                handleDeleteAddon(
                                  opt,
                                  cat.title || `Category #${cat.id}`
                                )
                              }
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-stone-200 bg-white text-red-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                              title="Delete"
                              aria-label="Delete addon"
                            >
                              <Trash2 className="h-3 w-3" strokeWidth={1.5} />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDrawerData({
                                  open: true,
                                  title: opt.title || `Addon #${opt.id}`,
                                  subtitle: `${cat.title || `Category #${cat.id}`} · ID ${opt.id}`,
                                  httpStatus: rawResponse?.httpStatus,
                                  returnedId: opt.id,
                                  data: opt,
                                })
                              }
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-stone-200 bg-white text-stone-500 hover:bg-stone-100"
                              title="View JSON"
                              aria-label="View JSON"
                            >
                              <Eye className="h-3 w-3" strokeWidth={1.5} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {addTarget && (
        <AddAddonModal
          category={addTarget}
          saving={creating}
          error={createError}
          onClose={() => setAddTarget(null)}
          onCreate={handleCreateAddon}
        />
      )}

      {editTarget && (
        <ExistingEditModal
          resource="addons"
          record={editTarget}
          categories={categories}
          saving={patching}
          error={patchError}
          onClose={() => setEditTarget(null)}
          onSave={handlePatchAddon}
        />
      )}

      <ResponseDrawer
        open={drawerData.open}
        onClose={() => setDrawerData((prev) => ({ ...prev, open: false }))}
        title={drawerData.title}
        subtitle={drawerData.subtitle}
        httpStatus={drawerData.httpStatus}
        status="success"
        returnedId={drawerData.returnedId}
        data={drawerData.data}
      />
    </div>
  );
}
