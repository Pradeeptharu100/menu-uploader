"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  RefreshCw,
  Search,
  ChevronLeft,
  ChevronRight,
  Eye,
  Play,
  RotateCcw,
  Check,
  AlertTriangle,
  Sparkles,
  Trash2,
  Pencil,
  Upload,
  X,
  ImageOff,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { JsonViewer, StatusBadge } from "@/components/json-viewer";
import { ResponseDrawer } from "@/components/response-drawer";
import { BulkPatchModal, ExistingEditModal } from "@/components/patch-modals";
import { useConfirmDialog } from "@/components/confirm-dialog";
import { AddonsGroupedView } from "@/components/addons-grouped-view";
import {
  RESOURCE_CONFIGS,
  formatShortDate,
  getDuplicateKey,
  getRecordId,
  getRecordTitle,
  validateRecord,
} from "@/lib/resources";
import type {
  AddonEncodingMode,
  BulkRowResult,
  ProxyApiResponse,
  ResourceKey,
} from "@/lib/types";

function extractItems(payload: unknown): {
  items: Record<string, unknown>[];
  total: number | null;
  hasNext: boolean;
  hasPrevious: boolean;
} {
  if (Array.isArray(payload)) {
    return {
      items: payload.filter(
        (x): x is Record<string, unknown> => Boolean(x) && typeof x === "object"
      ),
      total: payload.length,
      hasNext: false,
      hasPrevious: false,
    };
  }
  if (payload && typeof payload === "object") {
    const obj = payload as Record<string, unknown>;
    for (const key of ["results", "data", "items"] as const) {
      const val = obj[key];
      if (Array.isArray(val)) {
        return {
          items: val.filter(
            (x): x is Record<string, unknown> => Boolean(x) && typeof x === "object"
          ),
          total: typeof obj.count === "number" ? obj.count : val.length,
          hasNext: Boolean(obj.next),
          hasPrevious: Boolean(obj.previous),
        };
      }
    }
    if (obj.data && typeof obj.data === "object") {
      const inner = obj.data as Record<string, unknown>;
      for (const key of ["results", "items"] as const) {
        const val = inner[key];
        if (Array.isArray(val)) {
          return {
            items: val.filter(
              (x): x is Record<string, unknown> => Boolean(x) && typeof x === "object"
            ),
            total: typeof inner.count === "number" ? inner.count : val.length,
            hasNext: Boolean(inner.next),
            hasPrevious: Boolean(inner.previous),
          };
        }
      }
    }
  }
  return { items: [], total: null, hasNext: false, hasPrevious: false };
}

function extractNestedAddonOptions(
  addonCategories: Record<string, unknown>[]
): Record<string, unknown>[] {
  const rows: Record<string, unknown>[] = [];
  for (const ac of addonCategories) {
    const options = Array.isArray(ac.addons)
      ? (ac.addons as Record<string, unknown>[])
      : [];
    for (const opt of options) {
      rows.push({
        ...opt,
        _addon_category_title: ac.title,
        _addon_category_id: ac.id,
      });
    }
  }
  return rows;
}

interface ParsedRow {
  index: number;
  record: Record<string, unknown>;
  title: string;
  errors: string[];
  isDuplicate: boolean;
}

export function BulkManager({ resource }: { resource: ResourceKey }) {
  const config = RESOURCE_CONFIGS[resource];
  const { confirm, dialog } = useConfirmDialog();
  const [tab, setTab] = useState<"existing" | "bulk">("existing");

  // Existing Records state
  const [records, setRecords] = useState<Record<string, unknown>[]>([]);
  const [rawListResponse, setRawListResponse] = useState<ProxyApiResponse | null>(null);
  const [showRawList, setShowRawList] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("asc");
  const [ordering, setOrdering] = useState("title");
  const [locationIdFilter, setLocationIdFilter] = useState("1");
  const [categoryIdFilter, setCategoryIdFilter] = useState("");
  const [offset, setOffset] = useState(0);
  const [limit, setLimit] = useState(
    resource === "categories" ? 50 : resource === "item-location" ? 50 : 20
  );
  const [total, setTotal] = useState<number | null>(null);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrevious, setHasPrevious] = useState(false);

  // Food items match filter & bulk delete state
  const [matchMode, setMatchMode] = useState<"contains" | "starts" | "ends">("contains");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleting, setDeleting] = useState(false);
  const [deleteProgress, setDeleteProgress] = useState<{
    total: number;
    done: number;
    deleted: number;
    failed: number;
    errors: { id: string; title: string; error: string }[];
  } | null>(null);

  // PATCH single & bulk edit state (Food Items & Menu Categories)
  const [editingExisting, setEditingExisting] = useState<Record<string, unknown> | null>(null);
  const [patchingSingle, setPatchingSingle] = useState(false);
  const [patchSingleError, setPatchSingleError] = useState<string | null>(null);
  const [bulkPatchOpen, setBulkPatchOpen] = useState(false);
  const [bulkPatching, setBulkPatching] = useState(false);
  const [patchProgress, setPatchProgress] = useState<{
    total: number;
    done: number;
    updated: number;
    failed: number;
    errors: { id: string; title: string; error: string }[];
  } | null>(null);

  const supportsBulkSelect =
    resource === "items" || resource === "categories" || resource === "addons";

  // Drawer state
  const [drawer, setDrawer] = useState<{
    open: boolean;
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
  }>({ open: false, title: "", data: null });

  // Bulk JSON state
  const [jsonText, setJsonText] = useState("");
  const [parseError, setParseError] = useState<string | null>(null);
  const [parsedRecords, setParsedRecords] = useState<Record<string, unknown>[]>([]);
  const [hasValidated, setHasValidated] = useState(false);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [imageFiles, setImageFiles] = useState<Record<number, File | null>>({});
  const addonEncoding: AddonEncodingMode = "repeated";
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingText, setEditingText] = useState("");
  const [editingError, setEditingError] = useState<string | null>(null);
  const [editMode, setEditMode] = useState<"form" | "json">("form");
  const [editingObj, setEditingObj] = useState<Record<string, unknown>>({});

  // Reference dropdowns for ID mapping
  const [refCategories, setRefCategories] = useState<Record<string, unknown>[]>([]);
  const [refItems, setRefItems] = useState<Record<string, unknown>[]>([]);
  const [refAddonCats, setRefAddonCats] = useState<Record<string, unknown>[]>([]);

  // Execution state
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<BulkRowResult[]>([]);
  const [progress, setProgress] = useState({
    total: 0,
    done: 0,
    success: 0,
    failed: 0,
    skipped: 0,
  });

  const fetchExisting = useCallback(async () => {
    setLoadingList(true);
    setListError(null);
    try {
      if (resource === "addons") {
        // Real endpoint: GET /menu/addon-categories/ returns nested addons[] on each category
        const qs = new URLSearchParams({
          sort,
          limit: "100",
          offset: "0",
        }).toString();
        const res = await fetch(`/api/menu/addon-categories?${qs}`, {
          cache: "no-store",
        });
        const json = (await res.json()) as ProxyApiResponse;
        setRawListResponse(json);
        if (!json.ok) {
          setListError(json.error || json.message);
          setRecords([]);
          setTotal(null);
        } else {
          const list = extractItems(json.data);
          setRefAddonCats(list.items);
          const nested = extractNestedAddonOptions(list.items);
          setRecords(nested);
          setTotal(nested.length);
          setHasNext(false);
          setHasPrevious(false);
        }
        return;
      }

      const params = new URLSearchParams({
        offset: String(offset),
        limit: String(limit),
      });
      if (resource === "categories") {
        params.set("query", query);
        params.set("sort", sort);
      } else if (resource === "addon-categories") {
        params.set("sort", sort);
        if (query) params.set("query", query);
      } else if (resource === "items") {
        if (query) params.set("query", query);
      } else if (resource === "item-location") {
        params.set("query", query);
        params.set("ordering", ordering);
        if (locationIdFilter) params.set("location_id", locationIdFilter);
        if (categoryIdFilter) params.set("category_id", categoryIdFilter);
      }

      const res = await fetch(`/api/menu/${resource}?${params.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as ProxyApiResponse;
      setRawListResponse(json);
      if (!json.ok) {
        setListError(json.error || json.message);
        setRecords([]);
        setTotal(null);
      } else {
        const list = extractItems(json.data);
        setRecords(list.items);
        setTotal(list.total);
        setHasNext(list.hasNext || (list.total != null && offset + list.items.length < list.total));
        setHasPrevious(list.hasPrevious || offset > 0);
      }
    } catch {
      setListError("Network error while fetching records from local API proxy.");
    } finally {
      setLoadingList(false);
    }
  }, [resource, offset, limit, query, sort, ordering, locationIdFilter, categoryIdFilter]);

  useEffect(() => {
    const id = setTimeout(() => {
      void fetchExisting();
    }, 0);
    return () => clearTimeout(id);
  }, [fetchExisting]);

  // Fetch reference records for helpful ID mapping dropdowns
  useEffect(() => {
    if (resource === "items") {
      fetch("/api/menu/categories?query=&sort=asc&offset=0&limit=100")
        .then((r) => r.json())
        .then((j: ProxyApiResponse) => {
          if (j.ok) setRefCategories(extractItems(j.data).items);
        })
        .catch(() => {});
    }
    if (resource === "addons" || resource === "item-location") {
      fetch("/api/menu/addon-categories?sort=asc&offset=0&limit=100")
        .then((r) => r.json())
        .then((j: ProxyApiResponse) => {
          if (j.ok) setRefAddonCats(extractItems(j.data).items);
        })
        .catch(() => {});
    }
    if (resource === "item-location") {
      fetch("/api/menu/items?offset=0&limit=200")
        .then((r) => r.json())
        .then((j: ProxyApiResponse) => {
          if (j.ok) setRefItems(extractItems(j.data).items);
        })
        .catch(() => {});
    }
  }, [resource]);

  const existingDuplicateKeys = useMemo(() => {
    const set = new Set<string>();
    for (const row of records) {
      const key = getDuplicateKey(resource, row);
      if (key) set.add(key);
    }
    return set;
  }, [records, resource]);

  const displayedRecords = useMemo(() => {
    if (!supportsBulkSelect || !query.trim()) return records;
    const needle = query.trim().toLowerCase();
    return records.filter((row, idx) => {
      const title = getRecordTitle(resource, row, idx).toLowerCase();
      if (matchMode === "starts") return title.startsWith(needle);
      if (matchMode === "ends") return title.endsWith(needle);
      return title.includes(needle);
    });
  }, [records, resource, supportsBulkSelect, query, matchMode]);

  const selectableIds = useMemo(() => {
    if (!supportsBulkSelect) return [];
    return displayedRecords
      .map((row) => getRecordId(row))
      .filter((id): id is string | number => id != null)
      .map(String);
  }, [displayedRecords, supportsBulkSelect]);

  const allVisibleSelected =
    selectableIds.length > 0 &&
    selectableIds.every((id) => selectedIds.includes(id));

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !selectableIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...selectableIds])));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBulkDeleteItems = async () => {
    if (selectedIds.length === 0 || deleting) return;
    const confirmed = await confirm({
      title: "Delete selected food items?",
      description: `Delete ${selectedIds.length} selected food item${selectedIds.length === 1 ? "" : "s"}? This cannot be undone.`,
    });
    if (!confirmed) return;

    const idToTitle = new Map<string, string>();
    records.forEach((row, idx) => {
      const rid = getRecordId(row);
      if (rid != null) idToTitle.set(String(rid), getRecordTitle(resource, row, idx));
    });

    const targets = [...selectedIds];
    setDeleting(true);
    setDeleteProgress({
      total: targets.length,
      done: 0,
      deleted: 0,
      failed: 0,
      errors: [],
    });

    let done = 0;
    let deleted = 0;
    let failed = 0;
    const errors: { id: string; title: string; error: string }[] = [];
    const deletedIds = new Set<string>();

    for (const id of targets) {
      const title = idToTitle.get(id) || `#${id}`;
      try {
        const res = await fetch(
          `/api/menu/${resource}/${encodeURIComponent(id)}?title=${encodeURIComponent(title)}`,
          { method: "DELETE" }
        );
        const json = (await res.json()) as ProxyApiResponse;
        done += 1;
        if (json.ok) {
          deleted += 1;
          deletedIds.add(id);
        } else {
          failed += 1;
          errors.push({
            id,
            title,
            error: json.error || json.message || "Delete failed",
          });
        }
      } catch {
        done += 1;
        failed += 1;
        errors.push({ id, title, error: "Network error" });
      }
      setDeleteProgress({
        total: targets.length,
        done,
        deleted,
        failed,
        errors: [...errors],
      });
    }

    setSelectedIds((prev) => prev.filter((id) => !deletedIds.has(id)));
    setDeleting(false);
    fetchExisting();
  };

  const handleSaveSinglePatch = async (
    payload: Record<string, unknown>,
    imageFile: File | null
  ) => {
    if (!editingExisting || (!supportsBulkSelect && resource !== "addon-categories")) return;
    const id = getRecordId(editingExisting);
    if (id == null) return;
    setPatchingSingle(true);
    setPatchSingleError(null);
    try {
      let res: Response;
      if (resource === "addon-categories") {
        const fd = new FormData();
        for (const key of ["title", "maximum_order", "minimum_requirements", "select_type"]) {
          if (payload[key] != null) fd.append(key, String(payload[key]));
        }
        res = await fetch(`/api/menu/${resource}/${encodeURIComponent(String(id))}`, {
          method: "PATCH",
          body: fd,
        });
      } else if ((resource === "items" || resource === "addons") && imageFile) {
        const fd = new FormData();
        fd.append("record", JSON.stringify(payload));
        fd.append("image", imageFile, imageFile.name);
        res = await fetch(`/api/menu/${resource}/${encodeURIComponent(String(id))}`, {
          method: "PATCH",
          body: fd,
        });
      } else {
        res = await fetch(`/api/menu/${resource}/${encodeURIComponent(String(id))}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }
      const json = (await res.json()) as ProxyApiResponse;
      if (!json.ok) {
        setPatchSingleError(json.error || json.message || "Update failed");
      } else {
        setEditingExisting(null);
        fetchExisting();
      }
    } catch {
      setPatchSingleError("Network error while sending PATCH request.");
    } finally {
      setPatchingSingle(false);
    }
  };

  const handleDeleteAddonCategory = async (row: Record<string, unknown>) => {
    const id = getRecordId(row);
    if (id == null || deleting) return;
    const title = getRecordTitle(resource, row);
    if (!(await confirm({
      title: "Delete addon category?",
      description: `Delete addon category "${title}"? This cannot be undone.`,
    }))) return;
    setDeleting(true);
    try {
      const res = await fetch(
        `/api/menu/addon-categories/${encodeURIComponent(String(id))}?title=${encodeURIComponent(title)}`,
        { method: "DELETE" }
      );
      const json = (await res.json()) as ProxyApiResponse;
      if (json.ok) {
        fetchExisting();
      } else {
        setDrawer({ open: true, title: `Delete ${title}`, status: "failed",
          httpStatus: json.httpStatus, message: json.message, error: json.error,
          data: json.data, isPublishedDetail: false });
      }
    } catch {
      setDrawer({ open: true, title: `Delete ${title}`, status: "failed",
        error: "Network error while deleting addon category.", data: null, isPublishedDetail: false });
    } finally {
      setDeleting(false);
    }
  };

  const handleApplyBulkPatch = async (options: {
    fields: Record<string, unknown>;
    titleFind?: string;
    titleReplace?: string;
  }) => {
    if (selectedIds.length === 0 || !supportsBulkSelect || bulkPatching) return;
    const rowById = new Map<string, Record<string, unknown>>();
    records.forEach((row) => {
      const rid = getRecordId(row);
      if (rid != null) rowById.set(String(rid), row);
    });

    const targets = [...selectedIds];
    setBulkPatching(true);
    setPatchProgress({
      total: targets.length,
      done: 0,
      updated: 0,
      failed: 0,
      errors: [],
    });

    let done = 0;
    let updated = 0;
    let failed = 0;
    const errors: { id: string; title: string; error: string }[] = [];

    for (const id of targets) {
      const row = rowById.get(id);
      const currentTitle = row ? getRecordTitle(resource, row) : `#${id}`;
      const patchPayload: Record<string, unknown> = { ...options.fields };
      if (options.titleFind && row && typeof row.title === "string") {
        patchPayload.title = row.title
          .split(options.titleFind)
          .join(options.titleReplace ?? "")
          .trim();
      }

      try {
        const res = await fetch(`/api/menu/${resource}/${encodeURIComponent(id)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patchPayload),
        });
        const json = (await res.json()) as ProxyApiResponse;
        done += 1;
        if (json.ok) {
          updated += 1;
        } else {
          failed += 1;
          errors.push({
            id,
            title: currentTitle,
            error: json.error || json.message || "PATCH failed",
          });
        }
      } catch {
        done += 1;
        failed += 1;
        errors.push({ id, title: currentTitle, error: "Network error" });
      }

      setPatchProgress({
        total: targets.length,
        done,
        updated,
        failed,
        errors: [...errors],
      });
    }

    setBulkPatching(false);
    setBulkPatchOpen(false);
    setSelectedIds([]);
    fetchExisting();
  };

  const parseJsonInput = useCallback((raw: string): Record<string, unknown>[] | null => {
    if (!raw.trim()) {
      setParseError("Paste a JSON array of records to preview and validate.");
      setParsedRecords([]);
      setHasValidated(true);
      return null;
    }
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        setParseError("Expected a JSON array at the root (e.g. [ { ... }, { ... } ]).");
        setParsedRecords([]);
        setHasValidated(true);
        return null;
      }
      if (parsed.length === 0) {
        setParseError("The JSON array is empty.");
        setParsedRecords([]);
        setHasValidated(true);
        return null;
      }
      const normalized = parsed.map((item) =>
        item && typeof item === "object" && !Array.isArray(item)
          ? (item as Record<string, unknown>)
          : ({ _invalidValue: item } as Record<string, unknown>)
      );
      setParseError(null);
      setParsedRecords(normalized);
      setHasValidated(true);
      return normalized;
    } catch (err) {
      setParseError(
        `Invalid JSON: ${err instanceof Error ? err.message : "Syntax error"}`
      );
      setParsedRecords([]);
      setHasValidated(true);
      return null;
    }
  }, []);

  const parsedRows: ParsedRow[] = useMemo(() => {
    return parsedRecords.map((record, index) => {
      const errors = "_invalidValue" in record ? ["Expected a JSON object"] : validateRecord(resource, record);
      const dupKey = getDuplicateKey(resource, record);
      const isDuplicate = Boolean(dupKey && existingDuplicateKeys.has(dupKey));
      return {
        index,
        record,
        title: getRecordTitle(resource, record, index),
        errors,
        isDuplicate,
      };
    });
  }, [parsedRecords, resource, existingDuplicateKeys]);

  const invalidCount = parsedRows.filter((r) => r.errors.length > 0).length;
  const duplicateCount = parsedRows.filter((r) => r.isDuplicate).length;
  const willSubmitCount = parsedRows.filter(
    (r) => r.errors.length === 0 && !(skipDuplicates && r.isDuplicate)
  ).length;

  const handleLoadSample = () => {
    const formatted = JSON.stringify(config.sampleJson, null, 2);
    setJsonText(formatted);
    setResults([]);
    setImageFiles({});
    parseJsonInput(formatted);
  };

  const handleFormat = () => {
    const items = parseJsonInput(jsonText);
    if (items) {
      setJsonText(JSON.stringify(items, null, 2));
    }
  };

  const handleClear = () => {
    setJsonText("");
    setParsedRecords([]);
    setParseError(null);
    setHasValidated(false);
    setResults([]);
    setImageFiles({});
  };

  const handleApplyFieldToAll = (field: string, value: unknown) => {
    const current = parsedRecords.length > 0 ? parsedRecords : parseJsonInput(jsonText);
    if (!current || current.length === 0) return;
    const updated = current.map((rec) => ({ ...rec, [field]: value }));
    setParsedRecords(updated);
    setJsonText(JSON.stringify(updated, null, 2));
  };

  const handleOpenPublishedDetail = async (id: string | number) => {
    setDrawer({
      open: true,
      title: `Published item #${id}`,
      subtitle: `GET /menu/item-location/${id}/`,
      data: null,
      loading: true,
      isPublishedDetail: true,
    });
    try {
      const res = await fetch(`/api/menu/item-location/${encodeURIComponent(String(id))}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as ProxyApiResponse;
      setDrawer({
        open: true,
        title: `Published item #${id}`,
        subtitle: `GET /menu/item-location/${id}/`,
        httpStatus: json.httpStatus,
        status: json.ok ? "success" : "failed",
        returnedId: id,
        message: json.message,
        error: json.error,
        durationMs: json.durationMs,
        data: json.data,
        loading: false,
        isPublishedDetail: true,
      });
    } catch {
      setDrawer((prev) => ({
        ...prev,
        loading: false,
        status: "failed",
        error: "Failed to fetch item-location detail.",
      }));
    }
  };

  const postSingleRecord = async (
    row: ParsedRow
  ): Promise<ProxyApiResponse> => {
    const file = imageFiles[row.index];
    if (resource === "categories" || resource === "addon-categories") {
      const res = await fetch(`/api/menu/${resource}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(row.record),
      });
      return (await res.json()) as ProxyApiResponse;
    }

    if (resource === "item-location") {
      const fd = new FormData();
      fd.append("record", JSON.stringify(row.record));
      fd.append("addonEncoding", addonEncoding);
      const res = await fetch(`/api/menu/item-location`, {
        method: "POST",
        body: fd,
      });
      return (await res.json()) as ProxyApiResponse;
    }

    // items or addons (multipart)
    if (file) {
      const fd = new FormData();
      fd.append("record", JSON.stringify(row.record));
      fd.append("image", file, file.name);
      const res = await fetch(`/api/menu/${resource}`, {
        method: "POST",
        body: fd,
      });
      return (await res.json()) as ProxyApiResponse;
    } else {
      const res = await fetch(`/api/menu/${resource}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(row.record),
      });
      return (await res.json()) as ProxyApiResponse;
    }
  };

  const runBulk = async (targetRows: ParsedRow[], isRetry = false) => {
    if (targetRows.length === 0) return;
    setRunning(true);

    const initialResults: BulkRowResult[] = isRetry
      ? [...results]
      : parsedRows.map((row) => ({
          index: row.index,
          record: row.record,
          title: row.title,
          status:
            row.errors.length > 0
              ? "failed"
              : skipDuplicates && row.isDuplicate
                ? "skipped"
                : "pending",
          httpStatus: null,
          returnedId: null,
          message:
            row.errors.length > 0
              ? row.errors.join(", ")
              : skipDuplicates && row.isDuplicate
                ? "Skipped duplicate"
                : "Waiting",
          error: row.errors.length > 0 ? row.errors.join(", ") : null,
          responseBody: null,
        }));

    setResults(initialResults);

    const runnable = targetRows.filter(
      (r) => r.errors.length === 0 && (isRetry || !(skipDuplicates && r.isDuplicate))
    );
    let done = 0;
    let success = initialResults.filter((r) => r.status === "success").length;
    let failed = initialResults.filter(
      (r) => r.status === "failed" || r.status === "uncertain"
    ).length;
    const skipped = initialResults.filter((r) => r.status === "skipped").length;

    setProgress({
      total: runnable.length,
      done: 0,
      success,
      failed,
      skipped,
    });

    for (const row of runnable) {
      setResults((prev) =>
        prev.map((r) =>
          r.index === row.index
            ? { ...r, status: "running", message: "Sending POST request..." }
            : r
        )
      );

      let resp: ProxyApiResponse;
      try {
        resp = await postSingleRecord(row);
      } catch {
        resp = {
          ok: false,
          httpStatus: null,
          durationMs: 0,
          endpoint: config.postEndpoint,
          method: "POST",
          message: "Network error",
          error: "Request failed before receiving a response. Check existing records before retrying.",
          returnedId: null,
          uncertain: true,
          data: null,
        };
      }

      done += 1;
      const newStatus = resp.ok
        ? "success"
        : resp.uncertain
          ? "uncertain"
          : "failed";
      if (resp.ok) {
        success += 1;
      } else {
        failed += 1;
      }

      setResults((prev) =>
        prev.map((r) =>
          r.index === row.index
            ? {
                ...r,
                status: newStatus,
                httpStatus: resp.httpStatus,
                returnedId: resp.returnedId,
                message: resp.message,
                error: resp.error,
                responseBody: resp.data,
                durationMs: resp.durationMs,
              }
            : r
        )
      );

      setProgress({
        total: runnable.length,
        done,
        success,
        failed,
        skipped,
      });
    }

    setRunning(false);
    fetchExisting();
  };

  const handleStartBulk = () => {
    const items = parseJsonInput(jsonText);
    if (!items) return;
    runBulk(parsedRows, false);
  };

  const handleRetryFailed = () => {
    const failedIndexes = new Set(
      results.filter((r) => r.status === "failed").map((r) => r.index)
    );
    const retryRows = parsedRows.filter((r) => failedIndexes.has(r.index));
    if (retryRows.length === 0) return;
    runBulk(retryRows, true);
  };

  const openEditRow = (row: ParsedRow) => {
    setEditingIndex(row.index);
    setEditingObj({ ...row.record });
    setEditingText(JSON.stringify(row.record, null, 2));
    setEditMode("form");
    setEditingError(null);
  };

  const updateEditingField = (key: string, value: unknown) => {
    setEditingObj((prev) => {
      const next = { ...prev, [key]: value };
      setEditingText(JSON.stringify(next, null, 2));
      return next;
    });
    setEditingError(null);
  };

  const switchEditMode = (nextMode: "form" | "json") => {
    if (nextMode === "form") {
      try {
        const parsed = JSON.parse(editingText);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          setEditingError("Record must be a JSON object before switching to Form.");
          return;
        }
        setEditingObj(parsed as Record<string, unknown>);
        setEditingError(null);
        setEditMode("form");
      } catch (err) {
        setEditingError(err instanceof Error ? err.message : "Invalid JSON");
      }
    } else {
      setEditingText(JSON.stringify(editingObj, null, 2));
      setEditingError(null);
      setEditMode("json");
    }
  };

  const saveEditRow = () => {
    if (editingIndex === null) return;
    try {
      const obj =
        editMode === "form" ? editingObj : JSON.parse(editingText);
      if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
        setEditingError("Record must be a JSON object.");
        return;
      }
      const next = parsedRecords.map((rec, idx) =>
        idx === editingIndex ? (obj as Record<string, unknown>) : rec
      );
      setParsedRecords(next);
      setJsonText(JSON.stringify(next, null, 2));
      setEditingIndex(null);
    } catch (err) {
      setEditingError(err instanceof Error ? err.message : "Invalid JSON");
    }
  };

  const failedOnlyCount = results.filter((r) => r.status === "failed").length;
  const uncertainCount = results.filter((r) => r.status === "uncertain").length;

  return (
    <div className="animate-panel space-y-5">
      {dialog}
      <PageHeader
        title={config.label}
        description={config.description}
        endpoint={config.postEndpoint}
        method={config.getEndpoint ? "GET / POST" : "POST"}
      />

      {config.schemaNote && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#b45309]/20 bg-[#fef3c7]/40 px-4 py-3 text-[13px] text-[#78350f]">
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-[#b45309]"
            strokeWidth={1.5}
          />
          <span>{config.schemaNote}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-black/[0.08]">
        <button
          type="button"
          onClick={() => setTab("existing")}
          className={`relative px-3.5 py-2.5 text-[14px] transition-colors ${
            tab === "existing"
              ? "font-medium text-[#171717]"
              : "text-[#737373] hover:text-[#171717]"
          }`}
        >
          Existing records
          {total != null && (
            <span className="ml-1.5 font-mono text-[11px] text-[#737373] tabular-nums">
              {total}
            </span>
          )}
          {tab === "existing" && (
            <span className="absolute right-0 bottom-0 left-0 h-[2px] bg-[#171717]" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setTab("bulk")}
          className={`relative px-3.5 py-2.5 text-[14px] transition-colors ${
            tab === "bulk"
              ? "font-medium text-[#171717]"
              : "text-[#737373] hover:text-[#171717]"
          }`}
        >
          Bulk create
          {parsedRecords.length > 0 && (
            <span className="ml-1.5 font-mono text-[11px] text-[#b45309] tabular-nums">
              {parsedRecords.length}
            </span>
          )}
          {tab === "bulk" && (
            <span className="absolute right-0 bottom-0 left-0 h-[2px] bg-[#171717]" />
          )}
        </button>
      </div>

      {/* TAB 1: EXISTING RECORDS */}
      {tab === "existing" && resource === "addons" && (
        <AddonsGroupedView onCountChange={setTotal} />
      )}

      {tab === "existing" && resource !== "addons" && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#737373]"
                strokeWidth={1.5}
              />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setOffset(0);
                }}
                placeholder="Search"
                className="h-9 w-full rounded-lg border border-black/[0.08] bg-white pr-3 pl-8 text-[13px] text-[#171717] outline-none focus:border-[#171717]"
              />
            </div>

            {supportsBulkSelect && (
              <select
                value={matchMode}
                onChange={(e) =>
                  setMatchMode(e.target.value as "contains" | "starts" | "ends")
                }
                className="h-9 rounded-lg border border-black/[0.08] bg-white px-3 text-[13px] text-[#171717] outline-none"
                title="Filter titles by match position"
              >
                <option value="contains">Title contains</option>
                <option value="starts">Starts with</option>
                <option value="ends">Ends with</option>
              </select>
            )}

            {(resource === "categories" || resource === "addon-categories") && (
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setOffset(0);
                }}
                className="h-9 rounded-lg border border-black/[0.08] bg-white px-3 text-[13px] text-[#171717] outline-none"
              >
                <option value="asc">Sort: Ascending</option>
                <option value="desc">Sort: Descending</option>
              </select>
            )}

            {resource === "item-location" && (
              <input
                type="text"
                value={locationIdFilter}
                onChange={(e) => {
                  setLocationIdFilter(e.target.value);
                  setOffset(0);
                }}
                placeholder="location_id"
                className="h-9 w-28 rounded-lg border border-black/[0.08] bg-white px-3 font-mono text-[12px] text-[#171717] outline-none focus:border-[#171717]"
              />
            )}

            {resource === "item-location" && (
              <>
                <input
                  type="text"
                  value={categoryIdFilter}
                  onChange={(e) => {
                    setCategoryIdFilter(e.target.value);
                    setOffset(0);
                  }}
                  placeholder="category_id"
                  className="h-9 w-28 rounded-lg border border-black/[0.08] bg-white px-3 font-mono text-[12px] text-[#171717] outline-none focus:border-[#171717]"
                />
                <select
                  value={ordering}
                  onChange={(e) => setOrdering(e.target.value)}
                  className="h-9 rounded-lg border border-black/[0.08] bg-white px-3 text-[13px] text-[#171717] outline-none"
                >
                  <option value="title">Order: title</option>
                  <option value="-title">Order: -title</option>
                  <option value="price">Order: price</option>
                  <option value="-created_at">Order: newest</option>
                </select>
              </>
            )}

            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowRawList((v) => !v)}
                className="inline-flex h-9 items-center rounded-lg border border-black/[0.08] bg-white px-3 text-[13px] text-[#525252] hover:bg-[#f4f4f5] hover:text-[#171717]"
              >
                {showRawList ? "Hide raw JSON" : "Raw JSON"}
              </button>
              <button
                type="button"
                onClick={fetchExisting}
                disabled={loadingList}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-black/[0.08] bg-white px-3 text-[13px] font-medium text-[#171717] hover:bg-[#f4f4f5] disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadingList ? "animate-spin" : ""}`}
                  strokeWidth={1.5}
                />
                Refresh
              </button>
            </div>
          </div>

          {supportsBulkSelect && selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/[0.12] bg-white px-4 py-2.5">
              <div className="flex items-center gap-3 text-[13px]">
                <span className="font-medium text-[#171717] tabular-nums">
                  {selectedIds.length} selected
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  disabled={deleting || bulkPatching}
                  className="text-[#525252] underline-offset-2 hover:text-[#171717] hover:underline disabled:opacity-50"
                >
                  Clear selection
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBulkPatchOpen(true)}
                  disabled={deleting || bulkPatching}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#171717] px-3 text-[12px] font-medium text-white transition-colors hover:bg-[#2a2a2a] disabled:opacity-60"
                >
                  <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                  {bulkPatching && patchProgress
                    ? `Updating ${patchProgress.done}/${patchProgress.total}...`
                    : `Bulk edit (${selectedIds.length})`}
                </button>
                {resource === "items" && (
                  <button
                    type="button"
                    onClick={handleBulkDeleteItems}
                    disabled={deleting || bulkPatching}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#dc2626] px-3 text-[12px] font-medium text-white transition-colors hover:bg-[#b91c1c] disabled:opacity-60"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    {deleting && deleteProgress
                      ? `Deleting ${deleteProgress.done}/${deleteProgress.total}...`
                      : `Delete selected (${selectedIds.length})`}
                  </button>
                )}
              </div>
            </div>
          )}

          {supportsBulkSelect && patchProgress && (
            <div className="rounded-xl border border-black/[0.08] bg-white px-4 py-3 text-[13px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-[#171717] tabular-nums">
                  {bulkPatching
                    ? `Updating records: ${patchProgress.done} / ${patchProgress.total}`
                    : `Bulk edit finished: ${patchProgress.updated} updated, ${patchProgress.failed} failed`}
                </span>
                {!bulkPatching && (
                  <button
                    type="button"
                    onClick={() => setPatchProgress(null)}
                    className="text-[12px] text-[#737373] hover:text-[#171717]"
                  >
                    Dismiss
                  </button>
                )}
              </div>
              {patchProgress.errors.length > 0 && (
                <ul className="mt-2 space-y-1 border-t border-black/[0.06] pt-2 text-[12px] text-[#dc2626]">
                  {patchProgress.errors.map((err) => (
                    <li key={err.id}>
                      <span className="font-mono">#{err.id}</span> ({err.title}):{" "}
                      {err.error}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {resource === "items" && deleteProgress && (
            <div className="rounded-xl border border-black/[0.08] bg-white px-4 py-3 text-[13px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-[#171717] tabular-nums">
                  {deleting
                    ? `Deleting items: ${deleteProgress.done} / ${deleteProgress.total}`
                    : `Bulk delete finished: ${deleteProgress.deleted} deleted, ${deleteProgress.failed} failed`}
                </span>
                {!deleting && (
                  <button
                    type="button"
                    onClick={() => setDeleteProgress(null)}
                    className="text-[12px] text-[#737373] hover:text-[#171717]"
                  >
                    Dismiss
                  </button>
                )}
              </div>
              {deleteProgress.errors.length > 0 && (
                <ul className="mt-2 space-y-1 border-t border-black/[0.06] pt-2 text-[12px] text-[#dc2626]">
                  {deleteProgress.errors.map((err) => (
                    <li key={err.id}>
                      <span className="font-mono">#{err.id}</span> ({err.title}):{" "}
                      {err.error}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {listError && (
            <div className="rounded-xl border border-[#dc2626]/20 bg-[#dc2626]/5 px-4 py-3 text-[13px] text-[#b91c1c]">
              {listError}
            </div>
          )}

          {showRawList && rawListResponse && (
            <JsonViewer
              data={rawListResponse.data}
              title={`GET ${rawListResponse.endpoint}`}
              httpStatus={rawListResponse.httpStatus}
              durationMs={rawListResponse.durationMs}
              maxHeightClass="max-h-[360px]"
            />
          )}

          <div className="overflow-hidden rounded-xl border border-black/[0.08] bg-white">
            {loadingList ? (
              <div className="px-4 py-12 text-center text-[13px] text-[#737373]">
                Loading records from API...
              </div>
            ) : displayedRecords.length === 0 ? (
              <div className="px-4 py-12 text-center text-[13px] text-[#737373]">
                {resource === "items" && query.trim()
                  ? `No food items match "${query.trim()}" on this page. Try changing page size or match filter.`
                  : "No records returned."}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-black/[0.06] bg-[#fafafa] text-[12px] text-[#737373]">
                      {supportsBulkSelect && (
                        <th className="w-10 px-4 py-2.5">
                          <input
                            type="checkbox"
                            checked={allVisibleSelected}
                            onChange={toggleSelectAllVisible}
                            aria-label="Select all visible records"
                            className="h-4 w-4 cursor-pointer rounded border-black/20"
                          />
                        </th>
                      )}
                      <th className="px-4 py-2.5 font-normal">ID</th>
                      <th className="px-4 py-2.5 font-normal">Title</th>
                      {resource === "categories" && (
                        <>
                          <th className="px-4 py-2.5 font-normal">Items</th>
                          <th className="px-4 py-2.5 font-normal">Order</th>
                          <th className="px-4 py-2.5 font-normal">Status</th>
                        </>
                      )}
                      {resource === "items" && (
                        <>
                          <th className="px-4 py-2.5 font-normal">Image</th>
                          <th className="px-4 py-2.5 font-normal">Categories</th>
                        </>
                      )}
                      {resource === "addon-categories" && (
                        <>
                          <th className="px-4 py-2.5 font-normal">Type</th>
                          <th className="px-4 py-2.5 font-normal">Min / Max</th>
                        </>
                      )}
                      {resource === "item-location" && (
                        <>
                          <th className="px-4 py-2.5 font-normal">Item ID</th>
                          <th className="px-4 py-2.5 font-normal">Price</th>
                          <th className="px-4 py-2.5 font-normal">Addon groups</th>
                          <th className="px-4 py-2.5 font-normal">Available</th>
                        </>
                      )}
                      <th className="px-4 py-2.5 font-normal">Created</th>
                      <th className="px-4 py-2.5 font-normal text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {displayedRecords.map((row, idx) => {
                      const id = getRecordId(row);
                      const idStr = id != null ? String(id) : null;
                      const isChecked = Boolean(idStr && selectedIds.includes(idStr));
                      const title = getRecordTitle(resource, row, idx);
                      const itemObj =
                        row.item && typeof row.item === "object"
                          ? (row.item as Record<string, unknown>)
                          : null;
                      const cats = Array.isArray(row.item_categories)
                        ? (row.item_categories as Record<string, unknown>[])
                        : [];
                      const addonCats = Array.isArray(row.addon_categories)
                        ? (row.addon_categories as Record<string, unknown>[])
                        : [];

                      return (
                        <tr
                          key={`${String(id ?? idx)}-${idx}`}
                          className={`border-b border-black/[0.04] last:border-0 ${
                            isChecked ? "bg-[#fef2f2]/40" : "hover:bg-[#fafafa]"
                          }`}
                        >
                          {supportsBulkSelect && (
                            <td className="w-10 px-4 py-2.5">
                              {idStr && (
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => toggleSelectOne(idStr)}
                                  aria-label={`Select ${title}`}
                                  className="h-4 w-4 cursor-pointer rounded border-black/20"
                                />
                              )}
                            </td>
                          )}
                          <td className="px-4 py-2.5 font-mono text-[12px] text-[#737373] tabular-nums">
                            {id != null ? String(id) : "—"}
                          </td>
                          <td className="max-w-[260px] truncate px-4 py-2.5 font-medium text-[#171717]">
                            {title}
                          </td>
                          {resource === "categories" && (
                            <>
                              <td className="px-4 py-2.5 font-mono text-[12px] text-[#525252] tabular-nums">
                                {row.number_of_items != null
                                  ? String(row.number_of_items)
                                  : "—"}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-[12px] text-[#525252] tabular-nums">
                                {row.ordering_number != null
                                  ? String(row.ordering_number)
                                  : "—"}
                              </td>
                              <td className="px-4 py-2.5">
                                {typeof row.is_active === "boolean" ? (
                                  <span
                                    className={`inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-medium ${
                                      row.is_active
                                        ? "bg-[#16a34a]/10 text-[#15803d]"
                                        : "bg-[#f4f4f5] text-[#525252]"
                                    }`}
                                  >
                                    {row.is_active ? "Active" : "Inactive"}
                                  </span>
                                ) : (
                                  "—"
                                )}
                              </td>
                            </>
                          )}
                          {resource === "items" && (
                            <>
                              <td className="px-4 py-2">
                                {typeof row.image === "string" && row.image.trim() ? (
                                  /* eslint-disable-next-line @next/next/no-img-element */
                                  <img
                                    src={row.image}
                                    alt={title}
                                    className="h-9 w-9 rounded-md border border-black/[0.08] object-cover bg-[#f4f4f5]"
                                  />
                                ) : (
                                  <div
                                    className="flex h-9 w-9 items-center justify-center rounded-md border border-black/[0.08] bg-[#f4f4f5] text-[#a1a1aa]"
                                    title="No image"
                                  >
                                    <ImageOff className="h-4 w-4" strokeWidth={1.5} />
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-2.5 text-[12px] text-[#525252]">
                                {cats.length > 0
                                  ? cats
                                      .map((c) => `${String(c.title ?? "")} (#${String(c.id ?? "?")})`)
                                      .join(", ")
                                  : "—"}
                              </td>
                            </>
                          )}
                          {resource === "addon-categories" && (
                            <>
                              <td className="px-4 py-2.5 font-mono text-[12px] text-[#525252]">
                                {String(row.select_type ?? "—")}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-[12px] text-[#525252] tabular-nums">
                                {String(row.minimum_requirements ?? 0)} /{" "}
                                {String(row.maximum_order ?? 0)}
                              </td>
                            </>
                          )}
                          {resource === "item-location" && (
                            <>
                              <td className="px-4 py-2.5 font-mono text-[12px] text-[#525252] tabular-nums">
                                {itemObj?.id != null
                                  ? String(itemObj.id)
                                  : row.item_id != null
                                    ? String(row.item_id)
                                    : "—"}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-[12px] text-[#171717] tabular-nums">
                                {row.price != null ? `$${String(row.price)}` : "—"}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-[12px] text-[#525252] tabular-nums">
                                {addonCats.length}
                              </td>
                              <td className="px-4 py-2.5">
                                {typeof row.is_available === "boolean" ? (
                                  <span
                                    className={`inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-medium ${
                                      row.is_available
                                        ? "bg-[#16a34a]/10 text-[#15803d]"
                                        : "bg-[#f4f4f5] text-[#525252]"
                                    }`}
                                  >
                                    {row.is_available ? "Available" : "Hidden"}
                                  </span>
                                ) : (
                                  "—"
                                )}
                              </td>
                            </>
                          )}
                          <td className="px-4 py-2.5 text-[12px] text-[#737373] tabular-nums">
                            {formatShortDate(row.created_at)}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {(supportsBulkSelect || resource === "addon-categories") && id != null && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPatchSingleError(null);
                                    setEditingExisting(row);
                                  }}
                                  className="inline-flex h-7 items-center gap-1 rounded-md border border-black/[0.08] bg-white px-2.5 text-[12px] text-[#525252] hover:bg-[#f4f4f5] hover:text-[#171717]"
                                >
                                  <Pencil className="h-3 w-3" strokeWidth={1.5} />
                                  Edit
                                </button>
                              )}
                              {resource === "addon-categories" && id != null && (
                                <button
                                  type="button"
                                  disabled={deleting}
                                  onClick={() => handleDeleteAddonCategory(row)}
                                  className="inline-flex h-7 items-center gap-1 rounded-md border border-red-200 bg-white px-2.5 text-[12px] text-red-700 hover:bg-red-50 disabled:opacity-50"
                                >
                                  <Trash2 className="h-3 w-3" strokeWidth={1.5} />
                                  Delete
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  if (resource === "item-location" && id != null) {
                                    handleOpenPublishedDetail(id);
                                  } else {
                                    setDrawer({
                                      open: true,
                                      title,
                                      subtitle: `${config.label} · ID ${String(id ?? "—")}`,
                                      httpStatus: rawListResponse?.httpStatus,
                                      status: "success",
                                      returnedId: id,
                                      data: row,
                                      isPublishedDetail: false,
                                    });
                                  }
                                }}
                                className="inline-flex h-7 items-center gap-1 rounded-md border border-black/[0.08] bg-white px-2.5 text-[12px] text-[#525252] hover:bg-[#f4f4f5] hover:text-[#171717]"
                              >
                                <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
                                View
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.06] bg-[#fafafa] px-4 py-2.5 text-[12px] text-[#525252]">
                <div className="flex items-center gap-2 font-mono tabular-nums">
                  <span>
                    Showing {records.length === 0 ? 0 : offset + 1}–
                    {offset + records.length}
                    {total != null ? ` of ${total}` : ""}
                  </span>
                  <select
                    value={limit}
                    onChange={(e) => {
                      setLimit(Number(e.target.value));
                      setOffset(0);
                    }}
                    className="h-7 rounded border border-black/[0.08] bg-white px-2 font-sans text-[12px] text-[#171717]"
                  >
                    <option value={20}>20 / page</option>
                    <option value={50}>50 / page</option>
                    <option value={100}>100 / page</option>
                    {resource === "item-location" && (
                      <option value={500}>500 / page</option>
                    )}
                  </select>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!hasPrevious || loadingList}
                    onClick={() => setOffset(Math.max(0, offset - limit))}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-black/[0.08] bg-white px-2 text-[#171717] hover:bg-[#f4f4f5] disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={!hasNext || loadingList}
                    onClick={() => setOffset(offset + limit)}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-black/[0.08] bg-white px-2 text-[#171717] hover:bg-[#f4f4f5] disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
          </div>
        </div>
      )}

      {/* TAB 2: BULK CREATE */}
      {tab === "bulk" && (
        <div className="space-y-5">
          {/* Reference ID dropdown helpers */}
          {(resource === "items" ||
            resource === "addons" ||
            resource === "item-location") && (
            <div className="flex flex-wrap items-end gap-3 rounded-xl border border-black/[0.08] bg-white p-4">
              {resource === "items" && (
                <div>
                  <label className="mb-1 block text-[12px] text-[#525252]">
                    Apply category ID to all parsed items
                  </label>
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) {
                        handleApplyFieldToAll(
                          "item_categories_id",
                          Number(e.target.value)
                        );
                      }
                    }}
                    className="h-9 rounded-lg border border-black/[0.08] bg-white px-3 text-[13px] text-[#171717]"
                  >
                    <option value="">
                      {refCategories.length > 0
                        ? "Select existing category..."
                        : "No categories fetched"}
                    </option>
                    {refCategories.map((c, idx) => (
                      <option key={String(c.id ?? idx)} value={String(c.id ?? "")}>
                        #{String(c.id ?? "?")} — {String(c.title ?? "Untitled")}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {resource === "addons" && (
                <div>
                  <label className="mb-1 block text-[12px] text-[#525252]">
                    Apply addon category ID to all options
                  </label>
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) {
                        handleApplyFieldToAll(
                          "addon_category",
                          Number(e.target.value)
                        );
                      }
                    }}
                    className="h-9 rounded-lg border border-black/[0.08] bg-white px-3 text-[13px] text-[#171717]"
                  >
                    <option value="">
                      {refAddonCats.length > 0
                        ? "Select addon category..."
                        : "No addon categories fetched"}
                    </option>
                    {refAddonCats.map((c, idx) => (
                      <option key={String(c.id ?? idx)} value={String(c.id ?? "")}>
                        #{String(c.id ?? "?")} — {String(c.title ?? "Untitled")}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {resource === "item-location" && (
                <>
                  <div>
                    <label className="mb-1 block text-[12px] text-[#525252]">
                      Reference food items ({refItems.length})
                    </label>
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) {
                          navigator.clipboard?.writeText(e.target.value).catch(() => {});
                        }
                      }}
                      className="h-9 max-w-[240px] rounded-lg border border-black/[0.08] bg-white px-3 text-[13px] text-[#171717]"
                    >
                      <option value="">Copy food item ID...</option>
                      {refItems.map((it, idx) => (
                        <option key={String(it.id ?? idx)} value={String(it.id ?? "")}>
                          #{String(it.id ?? "?")} — {String(it.title ?? "Untitled")}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] text-[#525252]">
                      Reference addon categories ({refAddonCats.length})
                    </label>
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) {
                          navigator.clipboard?.writeText(e.target.value).catch(() => {});
                        }
                      }}
                      className="h-9 max-w-[240px] rounded-lg border border-black/[0.08] bg-white px-3 text-[13px] text-[#171717]"
                    >
                      <option value="">Copy addon category ID...</option>
                      {refAddonCats.map((ac, idx) => (
                        <option key={String(ac.id ?? idx)} value={String(ac.id ?? "")}>
                          #{String(ac.id ?? "?")} — {String(ac.title ?? "Untitled")}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}
            </div>
          )}

          {/* JSON Editor */}
          <div className="overflow-hidden rounded-xl border border-black/[0.08] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.08] bg-[#fafafa] px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-medium text-[#171717]">
                  JSON array input
                </span>
                <span className="font-mono text-[11px] text-[#737373]">
                  {config.contentType}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleLoadSample}
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-black/[0.08] bg-white px-2.5 text-[12px] text-[#171717] hover:bg-[#f4f4f5]"
                >
                  <Sparkles className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Load sample
                </button>
                <button
                  type="button"
                  onClick={handleFormat}
                  className="inline-flex h-7 items-center rounded-md border border-black/[0.08] bg-white px-2.5 text-[12px] text-[#525252] hover:bg-[#f4f4f5] hover:text-[#171717]"
                >
                  Format
                </button>
                <button
                  type="button"
                  onClick={() => parseJsonInput(jsonText)}
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-black/[0.08] bg-white px-2.5 text-[12px] text-[#171717] hover:bg-[#f4f4f5]"
                >
                  <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Validate
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-black/[0.08] bg-white px-2.5 text-[12px] text-[#dc2626] hover:bg-[#dc2626]/5"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Clear
                </button>
              </div>
            </div>
            <textarea
              rows={11}
              value={jsonText}
              onChange={(e) => {
                setJsonText(e.target.value);
                if (hasValidated) setHasValidated(false);
              }}
              placeholder={`Paste a JSON array of ${config.singular} objects, e.g. [{ "title": "..." }, { "title": "..." }]`}
              spellCheck={false}
              className="w-full resize-y bg-white p-4 font-mono text-[12px] leading-5 text-[#171717] outline-none"
            />
          </div>

          {parseError && (
            <div className="rounded-xl border border-[#dc2626]/20 bg-[#dc2626]/5 px-4 py-3 text-[13px] text-[#b91c1c]">
              {parseError}
            </div>
          )}

          {/* Preview & Controls */}
          {parsedRows.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/[0.08] bg-white px-4 py-3">
                <div className="flex flex-wrap items-center gap-4 text-[13px]">
                  <span className="font-medium text-[#171717] tabular-nums">
                    {parsedRows.length} records parsed
                  </span>
                  {invalidCount > 0 && (
                    <span className="text-[#dc2626] tabular-nums">
                      {invalidCount} invalid
                    </span>
                  )}
                  {duplicateCount > 0 && (
                    <span className="text-[#b45309] tabular-nums">
                      {duplicateCount} potential duplicates
                    </span>
                  )}
                  <span className="text-[#525252] tabular-nums">
                    Will submit: <strong className="font-medium text-[#171717]">{willSubmitCount}</strong>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {duplicateCount > 0 && (
                    <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[#525252]">
                      <input
                        type="checkbox"
                        checked={skipDuplicates}
                        onChange={(e) => setSkipDuplicates(e.target.checked)}
                        className="h-4 w-4 rounded border-black/20"
                      />
                      Skip duplicates
                    </label>
                  )}

                  <button
                    type="button"
                    disabled={running || willSubmitCount === 0}
                    onClick={handleStartBulk}
                    className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#171717] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#2a2a2a] disabled:opacity-50"
                  >
                    <Play className="h-3.5 w-3.5" strokeWidth={1.5} />
                    {running
                      ? `Running (${progress.done}/${progress.total})`
                      : `Start bulk create (${willSubmitCount})`}
                  </button>
                </div>
              </div>

              {/* Preview Table */}
              <div className="overflow-hidden rounded-xl border border-black/[0.08] bg-white">
                <div className="border-b border-black/[0.06] bg-[#fafafa] px-4 py-2 text-[12px] font-medium text-[#525252]">
                  Preview records (sent sequentially, 1 POST request per row)
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-black/[0.06] text-[12px] text-[#737373]">
                        <th className="px-4 py-2 font-normal">#</th>
                        <th className="px-4 py-2 font-normal">Title</th>
                        <th className="px-4 py-2 font-normal">Key fields</th>
                        {config.supportsImage && (
                          <th className="px-4 py-2 font-normal">Optional image</th>
                        )}
                        <th className="px-4 py-2 font-normal">Validation</th>
                        <th className="px-4 py-2 font-normal text-right">Edit</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsedRows.map((row) => (
                        <tr
                          key={row.index}
                          className="border-b border-black/[0.04] last:border-0 hover:bg-[#fafafa]"
                        >
                          <td className="px-4 py-2.5 font-mono text-[12px] text-[#737373] tabular-nums">
                            {row.index + 1}
                          </td>
                          <td className="max-w-[200px] truncate px-4 py-2.5 font-medium text-[#171717]">
                            {row.title}
                          </td>
                          <td className="max-w-[260px] truncate px-4 py-2.5 font-mono text-[11px] text-[#525252]">
                            {resource === "categories" &&
                              `order=${String(row.record.ordering_number ?? "—")}, active=${String(row.record.is_active ?? "—")}`}
                            {resource === "items" &&
                              `item_categories_id=${String(row.record.item_categories_id ?? "—")}`}
                            {resource === "addon-categories" &&
                              `${String(row.record.select_type ?? "—")} min=${String(row.record.minimum_requirements ?? 0)} max=${String(row.record.maximum_order ?? 0)}`}
                            {resource === "addons" &&
                              `price=${String(row.record.price ?? "—")}, addon_category=${String(row.record.addon_category ?? "—")}`}
                            {resource === "item-location" &&
                              `item=${String(row.record.item_id ?? "—")}, loc=${String(row.record.location_id ?? "—")}, price=${String(row.record.price ?? "—")}`}
                          </td>
                          {config.supportsImage && (
                            <td className="px-4 py-2.5">
                              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-black/[0.08] bg-white px-2 py-1 text-[11px] text-[#525252] hover:bg-[#f4f4f5]">
                                <Upload className="h-3 w-3" strokeWidth={1.5} />
                                <span className="max-w-[110px] truncate">
                                  {imageFiles[row.index]?.name || "Attach"}
                                </span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0] || null;
                                    setImageFiles((prev) => ({
                                      ...prev,
                                      [row.index]: file,
                                    }));
                                  }}
                                />
                              </label>
                            </td>
                          )}
                          <td className="px-4 py-2.5">
                            {row.errors.length > 0 ? (
                              <span className="text-[12px] text-[#dc2626]">
                                {row.errors.join("; ")}
                              </span>
                            ) : row.isDuplicate ? (
                              <span className="inline-flex items-center rounded bg-[#b45309]/10 px-1.5 py-0.5 text-[11px] font-medium text-[#b45309]">
                                Duplicate {skipDuplicates ? "(will skip)" : ""}
                              </span>
                            ) : (
                              <span className="inline-flex items-center rounded bg-[#16a34a]/10 px-1.5 py-0.5 text-[11px] font-medium text-[#15803d]">
                                Ready
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => openEditRow(row)}
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-black/[0.08] bg-white px-2 text-[12px] text-[#525252] hover:bg-[#f4f4f5] hover:text-[#171717]"
                            >
                              <Pencil className="h-3 w-3" strokeWidth={1.5} />
                              Edit
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Progress & Results */}
          {results.length > 0 && (
            <div className="space-y-4">
              <div className="rounded-xl border border-black/[0.08] bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                  <span className="font-medium text-[#171717] tabular-nums">
                    {running
                      ? `Importing ${config.label.toLowerCase()}: ${progress.done} / ${progress.total}`
                      : `Completed: ${progress.done} / ${progress.total} submitted`}
                  </span>
                  <div className="flex items-center gap-4 font-mono text-[12px] tabular-nums">
                    <span className="text-[#15803d]">
                      Successful: {progress.success}
                    </span>
                    <span className="text-[#dc2626]">
                      Failed: {progress.failed}
                    </span>
                    <span className="text-[#737373]">
                      Remaining: {Math.max(0, progress.total - progress.done)}
                    </span>
                  </div>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#f4f4f5]">
                  <div
                    className="h-full bg-[#171717] transition-[width] duration-200"
                    style={{
                      width: `${
                        progress.total > 0
                          ? Math.round((progress.done / progress.total) * 100)
                          : 0
                      }%`,
                    }}
                  />
                </div>

                {!running && (failedOnlyCount > 0 || uncertainCount > 0) && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.06] pt-3">
                    <p className="text-[12px] text-[#525252]">
                      {uncertainCount > 0
                        ? "Timed-out or uncertain POST requests are not retried automatically. Check Existing records first to avoid duplicates."
                        : "You can retry only the failed records below."}
                    </p>
                    {failedOnlyCount > 0 && (
                      <button
                        type="button"
                        onClick={handleRetryFailed}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-black/[0.12] bg-white px-3 text-[12px] font-medium text-[#171717] hover:bg-[#f4f4f5]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                        Retry failed ({failedOnlyCount})
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="overflow-hidden rounded-xl border border-black/[0.08] bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-black/[0.06] bg-[#fafafa] text-[12px] text-[#737373]">
                        <th className="px-4 py-2 font-normal">Record</th>
                        <th className="px-4 py-2 font-normal">Status</th>
                        <th className="px-4 py-2 font-normal">HTTP</th>
                        <th className="px-4 py-2 font-normal">Returned ID</th>
                        <th className="px-4 py-2 font-normal">Message</th>
                      </tr>
                    </thead>
                    <tbody>
                      {results.map((r) => (
                        <tr
                          key={r.index}
                          onClick={() =>
                            setDrawer({
                              open: true,
                              title: r.title,
                              subtitle: `POST ${config.postEndpoint}`,
                              httpStatus: r.httpStatus,
                              status: r.status,
                              returnedId: r.returnedId,
                              message: r.message,
                              error: r.error,
                              durationMs: r.durationMs,
                              data: r.responseBody,
                            })
                          }
                          className="cursor-pointer border-b border-black/[0.04] last:border-0 hover:bg-[#fafafa]"
                        >
                          <td className="px-4 py-2.5 font-medium text-[#171717]">
                            {r.title}
                          </td>
                          <td className="px-4 py-2.5">
                            <StatusBadge status={r.status} />
                          </td>
                          <td className="px-4 py-2.5">
                            <StatusBadge httpStatus={r.httpStatus} />
                          </td>
                          <td className="px-4 py-2.5 font-mono text-[12px] text-[#171717] tabular-nums">
                            {r.returnedId != null ? String(r.returnedId) : "—"}
                          </td>
                          <td className="max-w-[280px] truncate px-4 py-2.5 text-[12px] text-[#525252]">
                            {r.error || r.message}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Inline Record Editor Modal */}
      {editingIndex !== null &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/25 backdrop-blur-[1px]"
            onClick={() => setEditingIndex(null)}
          />
          <div className="relative z-10 flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-black/[0.08] bg-white shadow-xl">
            <div className="flex items-center justify-between gap-3 border-b border-black/[0.08] px-4 py-3">
              <div className="flex items-center gap-3">
                <h3 className="text-[14px] font-medium text-[#171717]">
                  Edit record #{editingIndex + 1}
                </h3>
                <div className="inline-flex rounded-md border border-black/[0.08] bg-[#fafafa] p-0.5 text-[12px]">
                  <button
                    type="button"
                    onClick={() => switchEditMode("form")}
                    className={`rounded px-2 py-0.5 transition-colors ${
                      editMode === "form"
                        ? "bg-white font-medium text-[#171717] shadow-xs"
                        : "text-[#737373] hover:text-[#171717]"
                    }`}
                  >
                    Form
                  </button>
                  <button
                    type="button"
                    onClick={() => switchEditMode("json")}
                    className={`rounded px-2 py-0.5 transition-colors ${
                      editMode === "json"
                        ? "bg-white font-medium text-[#171717] shadow-xs"
                        : "text-[#737373] hover:text-[#171717]"
                    }`}
                  >
                    JSON
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingIndex(null)}
                className="rounded-md p-1 text-[#737373] hover:bg-[#f4f4f5] hover:text-[#171717]"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {editMode === "form" ? (
                <div className="space-y-3">
                  {Object.entries(editingObj).map(([key, value]) => {
                    if (typeof value === "boolean") {
                      return (
                        <div
                          key={key}
                          className="flex items-center justify-between gap-3 rounded-lg border border-black/[0.08] bg-[#fafafa] px-3 py-2.5"
                        >
                          <div>
                            <div className="font-mono text-[12px] font-medium text-[#171717]">
                              {key}
                            </div>
                            <div className="text-[11px] text-[#737373]">
                              {value ? "Enabled (true)" : "Disabled (false)"}
                            </div>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={value}
                            onClick={() => updateEditingField(key, !value)}
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                              value ? "bg-[#171717]" : "bg-[#d4d4d8]"
                            }`}
                          >
                            <span
                              className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                                value ? "translate-x-[18px]" : "translate-x-[3px]"
                              }`}
                            />
                          </button>
                        </div>
                      );
                    }

                    if (typeof value === "number") {
                      return (
                        <div key={key}>
                          <label className="mb-1 block font-mono text-[12px] text-[#525252]">
                            {key}
                          </label>
                          <input
                            type="number"
                            step="any"
                            value={Number.isNaN(value) ? "" : value}
                            onChange={(e) =>
                              updateEditingField(
                                key,
                                e.target.value === "" ? "" : Number(e.target.value)
                              )
                            }
                            className="h-9 w-full rounded-lg border border-black/[0.12] bg-white px-3 font-mono text-[13px] text-[#171717] outline-none focus:border-[#171717]"
                          />
                        </div>
                      );
                    }

                    if (typeof value === "string") {
                      const isLong = key === "description" || value.length > 60;
                      return (
                        <div key={key}>
                          <label className="mb-1 block font-mono text-[12px] text-[#525252]">
                            {key}
                          </label>
                          {isLong ? (
                            <textarea
                              rows={3}
                              value={value}
                              onChange={(e) => updateEditingField(key, e.target.value)}
                              className="w-full rounded-lg border border-black/[0.12] bg-white px-3 py-2 text-[13px] text-[#171717] outline-none focus:border-[#171717]"
                            />
                          ) : (
                            <input
                              type="text"
                              value={value}
                              onChange={(e) => updateEditingField(key, e.target.value)}
                              className="h-9 w-full rounded-lg border border-black/[0.12] bg-white px-3 text-[13px] text-[#171717] outline-none focus:border-[#171717]"
                            />
                          )}
                        </div>
                      );
                    }

                    return (
                      <div key={key}>
                        <label className="mb-1 block font-mono text-[12px] text-[#525252]">
                          {key}
                        </label>
                        <input
                          type="text"
                          value={JSON.stringify(value)}
                          onChange={(e) => {
                            try {
                              updateEditingField(key, JSON.parse(e.target.value));
                            } catch {
                              // Keep raw text in JSON mode for complex edits
                            }
                          }}
                          className="h-9 w-full rounded-lg border border-black/[0.12] bg-white px-3 font-mono text-[12px] text-[#171717] outline-none focus:border-[#171717]"
                        />
                      </div>
                    );
                  })}
                </div>
              ) : (
                <textarea
                  rows={10}
                  value={editingText}
                  onChange={(e) => setEditingText(e.target.value)}
                  spellCheck={false}
                  className="w-full rounded-lg border border-black/[0.12] bg-white p-3 font-mono text-[12px] leading-5 text-[#171717] outline-none focus:border-[#171717]"
                />
              )}
              {editingError && (
                <p className="mt-3 text-[12px] text-[#dc2626]">{editingError}</p>
              )}
            </div>
            <div className="flex justify-end gap-2 border-t border-black/[0.08] bg-[#fafafa] px-4 py-3">
              <button
                type="button"
                onClick={() => setEditingIndex(null)}
                className="h-9 rounded-lg border border-black/[0.08] bg-white px-3 text-[13px] text-[#525252] hover:bg-[#f4f4f5]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveEditRow}
                className="h-9 rounded-lg bg-[#171717] px-3.5 text-[13px] font-medium text-white hover:bg-[#2a2a2a]"
              >
                Save record
              </button>
            </div>
          </div>
        </div>,
          document.body
        )}

      {editingExisting && (supportsBulkSelect || resource === "addon-categories") && (
        <ExistingEditModal
          resource={resource}
          record={editingExisting}
          categories={resource === "addons" ? refAddonCats : refCategories}
          saving={patchingSingle}
          error={patchSingleError}
          onClose={() => setEditingExisting(null)}
          onSave={handleSaveSinglePatch}
        />
      )}

      {bulkPatchOpen && supportsBulkSelect && (
        <BulkPatchModal
          resource={resource}
          count={selectedIds.length}
          categories={resource === "addons" ? refAddonCats : refCategories}
          saving={bulkPatching}
          onClose={() => setBulkPatchOpen(false)}
          onApply={handleApplyBulkPatch}
        />
      )}

      <ResponseDrawer
        open={drawer.open}
        onClose={() => setDrawer((prev) => ({ ...prev, open: false }))}
        title={drawer.title}
        subtitle={drawer.subtitle}
        httpStatus={drawer.httpStatus}
        status={drawer.status}
        returnedId={drawer.returnedId}
        message={drawer.message}
        error={drawer.error}
        durationMs={drawer.durationMs}
        data={drawer.data}
        loading={drawer.loading}
        isPublishedDetail={drawer.isPublishedDetail}
      />
    </div>
  );
}
