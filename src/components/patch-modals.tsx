"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { X, Upload } from "lucide-react";

interface BoolSwitchRowProps {
  label: string;
  value: boolean;
  onChange: (next: boolean) => void;
}

function BoolSwitchRow({ label, value, onChange }: BoolSwitchRowProps) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-black/[0.08] bg-[#fafafa] px-3 py-2.5">
      <div>
        <div className="font-mono text-[12px] font-medium text-[#171717]">
          {label}
        </div>
        <div className="text-[11px] text-[#737373]">
          {value ? "Enabled (true)" : "Disabled (false)"}
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={value}
        onClick={() => onChange(!value)}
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

interface ExistingEditModalProps {
  resource: "items" | "categories" | "addons" | "addon-categories";
  record: Record<string, unknown>;
  categories: Record<string, unknown>[];
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>, imageFile: File | null) => void;
}

export function ExistingEditModal({
  resource,
  record,
  categories,
  saving,
  error,
  onClose,
  onSave,
}: ExistingEditModalProps) {
  const initialItemCategoryId = (() => {
    if (Array.isArray(record.item_categories) && record.item_categories.length > 0) {
      const first = record.item_categories[0] as Record<string, unknown>;
      if (first?.id != null) return String(first.id);
    }
    if (record.item_categories_id != null) return String(record.item_categories_id);
    return "";
  })();

  const [mode, setMode] = useState<"form" | "json">("form");
  const [formObj, setFormObj] = useState<Record<string, unknown>>(() =>
    resource === "items"
      ? {
          title: typeof record.title === "string" ? record.title : "",
          item_categories_id: initialItemCategoryId
            ? Number(initialItemCategoryId)
            : "",
        }
      : resource === "addon-categories"
        ? {
            title: typeof record.title === "string" ? record.title : "",
            maximum_order: Number(record.maximum_order ?? 0),
            minimum_requirements: Number(record.minimum_requirements ?? 0),
            select_type: String(record.select_type ?? "SINGLE"),
          }
      : resource === "addons"
        ? {
            title: typeof record.title === "string" ? record.title : "",
            price: record.price != null ? String(record.price) : "0.00",
            description:
              typeof record.description === "string" ? record.description : "",
            addon_category:
              record.addon_category != null
                ? Number(record.addon_category)
                : record._addon_category_id != null
                  ? Number(record._addon_category_id)
                  : "",
            quantity_option: Boolean(record.quantity_option),
            min_quantity: Number(record.min_quantity ?? 0),
            max_quantity: Number(record.max_quantity ?? 0),
          }
        : {
            title: typeof record.title === "string" ? record.title : "",
            is_featured: Boolean(record.is_featured),
            number_of_items:
              typeof record.number_of_items === "number"
                ? record.number_of_items
                : Number(record.number_of_items ?? 0),
            is_catering: Boolean(record.is_catering),
            is_active:
              record.is_active !== undefined ? Boolean(record.is_active) : true,
            description:
              typeof record.description === "string" ? record.description : "",
            ordering_number:
              typeof record.ordering_number === "number"
                ? record.ordering_number
                : Number(record.ordering_number ?? 1),
          }
  );
  const [jsonText, setJsonText] = useState(() => JSON.stringify(formObj, null, 2));
  const [localError, setLocalError] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);

  const updateField = (key: string, value: unknown) => {
    setFormObj((prev) => {
      const next = { ...prev, [key]: value };
      setJsonText(JSON.stringify(next, null, 2));
      return next;
    });
    setLocalError(null);
  };

  const handleSubmit = () => {
    if (mode === "json") {
      try {
        const parsed = JSON.parse(jsonText);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          setLocalError("Payload must be a JSON object.");
          return;
        }
        onSave(parsed as Record<string, unknown>, imageFile);
      } catch (err) {
        setLocalError(err instanceof Error ? err.message : "Invalid JSON");
      }
      return;
    }
    onSave(formObj, imageFile);
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/25 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <div className="relative z-10 flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-black/[0.08] bg-white shadow-xl">
        <div className="flex items-center justify-between gap-3 border-b border-black/[0.08] px-4 py-3">
          <div className="flex items-center gap-3">
            <h3 className="text-[14px] font-medium text-[#171717]">
              Edit{" "}
              {resource === "items"
                ? "food item"
                : resource === "addons"
                  ? "addon option"
                  : "category"}{" "}
              #{String(record.id ?? "")}
            </h3>
            <div className="inline-flex rounded-md border border-black/[0.08] bg-[#fafafa] p-0.5 text-[12px]">
              <button
                type="button"
                onClick={() => {
                  try {
                    const p = JSON.parse(jsonText);
                    if (p && typeof p === "object" && !Array.isArray(p)) {
                      setFormObj(p as Record<string, unknown>);
                    }
                    setLocalError(null);
                    setMode("form");
                  } catch {
                    setLocalError("Fix JSON before switching to Form.");
                  }
                }}
                className={`rounded px-2 py-0.5 ${
                  mode === "form"
                    ? "bg-white font-medium text-[#171717] shadow-xs"
                    : "text-[#737373] hover:text-[#171717]"
                }`}
              >
                Form
              </button>
              <button
                type="button"
                onClick={() => {
                  setJsonText(JSON.stringify(formObj, null, 2));
                  setLocalError(null);
                  setMode("json");
                }}
                className={`rounded px-2 py-0.5 ${
                  mode === "json"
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
            onClick={onClose}
            className="rounded-md p-1 text-[#737373] hover:bg-[#f4f4f5] hover:text-[#171717]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {mode === "form" ? (
            resource === "items" ? (
              <>
                <div>
                  <label className="mb-1 block font-mono text-[12px] text-[#525252]">
                    title
                  </label>
                  <input
                    type="text"
                    value={String(formObj.title ?? "")}
                    onChange={(e) => updateField("title", e.target.value)}
                    className="h-9 w-full rounded-lg border border-black/[0.12] bg-white px-3 text-[13px] text-[#171717] outline-none focus:border-[#171717]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[12px] text-[#525252]">
                    item_categories_id
                  </label>
                  {categories.length > 0 ? (
                    <select
                      value={String(formObj.item_categories_id ?? "")}
                      onChange={(e) =>
                        updateField(
                          "item_categories_id",
                          e.target.value ? Number(e.target.value) : ""
                        )
                      }
                      className="h-9 w-full rounded-lg border border-black/[0.12] bg-white px-3 text-[13px] text-[#171717] outline-none focus:border-[#171717]"
                    >
                      <option value="">Select category...</option>
                      {categories.map((c, idx) => (
                        <option key={String(c.id ?? idx)} value={String(c.id ?? "")}>
                          #{String(c.id ?? "?")} — {String(c.title ?? "Untitled")}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="number"
                      value={String(formObj.item_categories_id ?? "")}
                      onChange={(e) =>
                        updateField(
                          "item_categories_id",
                          e.target.value ? Number(e.target.value) : ""
                        )
                      }
                      className="h-9 w-full rounded-lg border border-black/[0.12] bg-white px-3 font-mono text-[13px] text-[#171717] outline-none focus:border-[#171717]"
                    />
                  )}
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[12px] text-[#525252]">
                    image (optional)
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-black/[0.12] bg-white px-3 py-2 text-[12px] text-[#525252] hover:bg-[#f4f4f5]">
                    <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>{imageFile ? imageFile.name : "Choose new image file"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>
              </>
            ) : resource === "addon-categories" ? (
              <>
                <div>
                  <label className="mb-1 block font-mono text-[12px] text-[#525252]">title</label>
                  <input
                    value={String(formObj.title ?? "")}
                    onChange={(e) => updateField("title", e.target.value)}
                    className="h-9 w-full rounded-lg border border-black/[0.12] px-3 text-[13px]"
                  />
                </div>
                {(["maximum_order", "minimum_requirements"] as const).map((key) => (
                  <div key={key}>
                    <label className="mb-1 block font-mono text-[12px] text-[#525252]">{key}</label>
                    <input
                      type="number"
                      min={0}
                      value={String(formObj[key] ?? "")}
                      onChange={(e) => updateField(key, e.target.value === "" ? "" : Number(e.target.value))}
                      className="h-9 w-full rounded-lg border border-black/[0.12] px-3 text-[13px]"
                    />
                  </div>
                ))}
                <div>
                  <label className="mb-1 block font-mono text-[12px] text-[#525252]">select_type</label>
                  <select
                    value={String(formObj.select_type ?? "SINGLE")}
                    onChange={(e) => updateField("select_type", e.target.value)}
                    className="h-9 w-full rounded-lg border border-black/[0.12] px-3 text-[13px]"
                  >
                    <option value="SINGLE">SINGLE</option>
                    <option value="MULTIPLE">MULTIPLE</option>
                  </select>
                </div>
              </>
            ) : resource === "addons" ? (
              <>
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className="mb-1 block font-mono text-[12px] text-[#525252]">
                      title
                    </label>
                    <input
                      type="text"
                      value={String(formObj.title ?? "")}
                      onChange={(e) => updateField("title", e.target.value)}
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
                      value={String(formObj.price ?? "")}
                      onChange={(e) => updateField("price", e.target.value)}
                      className="h-9 w-full rounded-lg border border-black/[0.12] bg-white px-3 font-mono text-[13px] text-[#171717] outline-none focus:border-[#171717]"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[12px] text-[#525252]">
                    addon_category
                  </label>
                  {categories.length > 0 ? (
                    <select
                      value={String(formObj.addon_category ?? "")}
                      onChange={(e) =>
                        updateField(
                          "addon_category",
                          e.target.value ? Number(e.target.value) : ""
                        )
                      }
                      className="h-9 w-full rounded-lg border border-black/[0.12] bg-white px-3 text-[13px] text-[#171717] outline-none focus:border-[#171717]"
                    >
                      <option value="">Select addon category...</option>
                      {categories.map((c, idx) => (
                        <option key={String(c.id ?? idx)} value={String(c.id ?? "")}>
                          #{String(c.id ?? "?")} — {String(c.title ?? "Untitled")}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="number"
                      value={String(formObj.addon_category ?? "")}
                      onChange={(e) =>
                        updateField(
                          "addon_category",
                          e.target.value ? Number(e.target.value) : ""
                        )
                      }
                      className="h-9 w-full rounded-lg border border-black/[0.12] bg-white px-3 font-mono text-[13px] text-[#171717] outline-none focus:border-[#171717]"
                    />
                  )}
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[12px] text-[#525252]">
                    description
                  </label>
                  <textarea
                    rows={2}
                    value={String(formObj.description ?? "")}
                    onChange={(e) => updateField("description", e.target.value)}
                    className="w-full rounded-lg border border-black/[0.12] bg-white px-3 py-2 text-[13px] text-[#171717] outline-none focus:border-[#171717]"
                  />
                </div>
                <BoolSwitchRow
                  label="quantity_option"
                  value={Boolean(formObj.quantity_option)}
                  onChange={(v) => updateField("quantity_option", v)}
                />
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-mono text-[12px] text-[#525252]">
                      min_quantity
                    </label>
                    <input
                      type="number"
                      value={Number(formObj.min_quantity ?? 0)}
                      onChange={(e) =>
                        updateField("min_quantity", Number(e.target.value || 0))
                      }
                      className="h-9 w-full rounded-lg border border-black/[0.12] bg-white px-3 font-mono text-[13px] text-[#171717] outline-none focus:border-[#171717]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[12px] text-[#525252]">
                      max_quantity
                    </label>
                    <input
                      type="number"
                      value={Number(formObj.max_quantity ?? 0)}
                      onChange={(e) =>
                        updateField("max_quantity", Number(e.target.value || 0))
                      }
                      className="h-9 w-full rounded-lg border border-black/[0.12] bg-white px-3 font-mono text-[13px] text-[#171717] outline-none focus:border-[#171717]"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[12px] text-[#525252]">
                    image (optional)
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-black/[0.12] bg-white px-3 py-2 text-[12px] text-[#525252] hover:bg-[#f4f4f5]">
                    <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>{imageFile ? imageFile.name : "Choose new image file"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="mb-1 block font-mono text-[12px] text-[#525252]">
                    title
                  </label>
                  <input
                    type="text"
                    value={String(formObj.title ?? "")}
                    onChange={(e) => updateField("title", e.target.value)}
                    className="h-9 w-full rounded-lg border border-black/[0.12] bg-white px-3 text-[13px] text-[#171717] outline-none focus:border-[#171717]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block font-mono text-[12px] text-[#525252]">
                      number_of_items
                    </label>
                    <input
                      type="number"
                      value={Number(formObj.number_of_items ?? 0)}
                      onChange={(e) =>
                        updateField("number_of_items", Number(e.target.value || 0))
                      }
                      className="h-9 w-full rounded-lg border border-black/[0.12] bg-white px-3 font-mono text-[13px] text-[#171717] outline-none focus:border-[#171717]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[12px] text-[#525252]">
                      ordering_number
                    </label>
                    <input
                      type="number"
                      value={Number(formObj.ordering_number ?? 1)}
                      onChange={(e) =>
                        updateField("ordering_number", Number(e.target.value || 0))
                      }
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
                    value={String(formObj.description ?? "")}
                    onChange={(e) => updateField("description", e.target.value)}
                    className="w-full rounded-lg border border-black/[0.12] bg-white px-3 py-2 text-[13px] text-[#171717] outline-none focus:border-[#171717]"
                  />
                </div>
                <BoolSwitchRow
                  label="is_featured"
                  value={Boolean(formObj.is_featured)}
                  onChange={(v) => updateField("is_featured", v)}
                />
                <BoolSwitchRow
                  label="is_catering"
                  value={Boolean(formObj.is_catering)}
                  onChange={(v) => updateField("is_catering", v)}
                />
                <BoolSwitchRow
                  label="is_active"
                  value={Boolean(formObj.is_active)}
                  onChange={(v) => updateField("is_active", v)}
                />
              </>
            )
          ) : (
            <textarea
              rows={10}
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              spellCheck={false}
              className="w-full rounded-lg border border-black/[0.12] bg-white p-3 font-mono text-[12px] leading-5 text-[#171717] outline-none focus:border-[#171717]"
            />
          )}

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
            type="button"
            onClick={handleSubmit}
            disabled={saving}
            className="h-9 rounded-lg bg-[#171717] px-3.5 text-[13px] font-medium text-white hover:bg-[#2a2a2a] disabled:opacity-60"
          >
            {saving ? "Saving PATCH..." : "Save changes"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

interface BulkPatchModalProps {
  resource: "items" | "categories" | "addons";
  count: number;
  categories: Record<string, unknown>[];
  saving: boolean;
  onClose: () => void;
  onApply: (options: {
    fields: Record<string, unknown>;
    titleFind?: string;
    titleReplace?: string;
  }) => void;
}

export function BulkPatchModal({
  resource,
  count,
  categories,
  saving,
  onClose,
  onApply,
}: BulkPatchModalProps) {
  // Title find/replace
  const [enableTitleReplace, setEnableTitleReplace] = useState(false);
  const [titleFind, setTitleFind] = useState("");
  const [titleReplace, setTitleReplace] = useState("");

  // Food items field
  const [enableCategory, setEnableCategory] = useState(false);
  const [categoryId, setCategoryId] = useState("");

  // Addon option fields
  const [enableAddonPrice, setEnableAddonPrice] = useState(false);
  const [addonPrice, setAddonPrice] = useState("0.00");
  const [enableQtyOption, setEnableQtyOption] = useState(false);
  const [qtyOption, setQtyOption] = useState(false);

  // Category fields
  const [enableFeatured, setEnableFeatured] = useState(false);
  const [isFeatured, setIsFeatured] = useState(false);
  const [enableCatering, setEnableCatering] = useState(false);
  const [isCatering, setIsCatering] = useState(true);
  const [enableActive, setEnableActive] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [enableNumItems, setEnableNumItems] = useState(false);
  const [numItems, setNumItems] = useState(0);
  const [enableOrdering, setEnableOrdering] = useState(false);
  const [orderingNumber, setOrderingNumber] = useState(1);
  const [enableDescription, setEnableDescription] = useState(false);
  const [description, setDescription] = useState("");

  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = () => {
    const fields: Record<string, unknown> = {};
    if (resource === "items") {
      if (enableCategory) {
        if (!categoryId) {
          setValidationError("Select a category ID or uncheck item_categories_id.");
          return;
        }
        fields.item_categories_id = Number(categoryId);
      }
    } else if (resource === "addons") {
      if (enableAddonPrice) fields.price = addonPrice;
      if (enableCategory) {
        if (!categoryId) {
          setValidationError("Select an addon category ID.");
          return;
        }
        fields.addon_category = Number(categoryId);
      }
      if (enableQtyOption) fields.quantity_option = qtyOption;
    } else {
      if (enableFeatured) fields.is_featured = isFeatured;
      if (enableCatering) fields.is_catering = isCatering;
      if (enableActive) fields.is_active = isActive;
      if (enableNumItems) fields.number_of_items = Number(numItems);
      if (enableOrdering) fields.ordering_number = Number(orderingNumber);
      if (enableDescription) fields.description = description;
    }

    const hasTitleOp = enableTitleReplace && titleFind.length > 0;
    if (Object.keys(fields).length === 0 && !hasTitleOp) {
      setValidationError("Enable at least one field to update.");
      return;
    }
    setValidationError(null);
    onApply({
      fields,
      titleFind: hasTitleOp ? titleFind : undefined,
      titleReplace: hasTitleOp ? titleReplace : undefined,
    });
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/25 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <div className="relative z-10 flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-black/[0.08] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-black/[0.08] px-4 py-3">
          <h3 className="text-[14px] font-medium text-[#171717]">
            Bulk edit {count} selected{" "}
            {resource === "items"
              ? "food items"
              : resource === "addons"
                ? "addon options"
                : "categories"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-[#737373] hover:bg-[#f4f4f5] hover:text-[#171717]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4 text-[13px]">
          <p className="text-[12px] text-[#737373]">
            Check only the fields you want to patch. Unchecked fields stay unchanged.
          </p>

          {/* Optional title find/replace */}
          <div className="rounded-lg border border-black/[0.08] bg-[#fafafa] p-3">
            <label className="flex cursor-pointer items-center gap-2 font-mono text-[12px] font-medium text-[#171717]">
              <input
                type="checkbox"
                checked={enableTitleReplace}
                onChange={(e) => setEnableTitleReplace(e.target.checked)}
                className="h-4 w-4 rounded border-black/20"
              />
              title (find & replace)
            </label>
            {enableTitleReplace && (
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={titleFind}
                  onChange={(e) => setTitleFind(e.target.value)}
                  placeholder='Find e.g. " PT"'
                  className="h-8 rounded-md border border-black/[0.12] bg-white px-2.5 text-[12px] outline-none"
                />
                <input
                  type="text"
                  value={titleReplace}
                  onChange={(e) => setTitleReplace(e.target.value)}
                  placeholder="Replace with (blank removes)"
                  className="h-8 rounded-md border border-black/[0.12] bg-white px-2.5 text-[12px] outline-none"
                />
              </div>
            )}
          </div>

          {resource === "items" ? (
            <div className="rounded-lg border border-black/[0.08] bg-[#fafafa] p-3">
              <label className="flex cursor-pointer items-center gap-2 font-mono text-[12px] font-medium text-[#171717]">
                <input
                  type="checkbox"
                  checked={enableCategory}
                  onChange={(e) => setEnableCategory(e.target.checked)}
                  className="h-4 w-4 rounded border-black/20"
                />
                item_categories_id
              </label>
              {enableCategory && (
                <div className="mt-2.5">
                  {categories.length > 0 ? (
                    <select
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className="h-9 w-full rounded-md border border-black/[0.12] bg-white px-2.5 text-[13px] outline-none"
                    >
                      <option value="">Select category...</option>
                      {categories.map((c, idx) => (
                        <option key={String(c.id ?? idx)} value={String(c.id ?? "")}>
                          #{String(c.id ?? "?")} — {String(c.title ?? "Untitled")}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="number"
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      placeholder="Category ID e.g. 45"
                      className="h-9 w-full rounded-md border border-black/[0.12] bg-white px-2.5 font-mono text-[13px] outline-none"
                    />
                  )}
                </div>
              )}
            </div>
          ) : resource === "addons" ? (
            <div className="space-y-2.5">
              <div className="rounded-lg border border-black/[0.08] bg-[#fafafa] p-3">
                <label className="flex cursor-pointer items-center gap-2 font-mono text-[12px] font-medium text-[#171717]">
                  <input
                    type="checkbox"
                    checked={enableAddonPrice}
                    onChange={(e) => setEnableAddonPrice(e.target.checked)}
                    className="h-4 w-4 rounded border-black/20"
                  />
                  price
                </label>
                {enableAddonPrice && (
                  <input
                    type="number"
                    step="0.01"
                    value={addonPrice}
                    onChange={(e) => setAddonPrice(e.target.value)}
                    className="mt-2 h-8 w-full rounded-md border border-black/[0.12] bg-white px-2.5 font-mono text-[12px]"
                  />
                )}
              </div>
              <div className="rounded-lg border border-black/[0.08] bg-[#fafafa] p-3">
                <label className="flex cursor-pointer items-center gap-2 font-mono text-[12px] font-medium text-[#171717]">
                  <input
                    type="checkbox"
                    checked={enableCategory}
                    onChange={(e) => setEnableCategory(e.target.checked)}
                    className="h-4 w-4 rounded border-black/20"
                  />
                  addon_category
                </label>
                {enableCategory && (
                  <div className="mt-2.5">
                    {categories.length > 0 ? (
                      <select
                        value={categoryId}
                        onChange={(e) => setCategoryId(e.target.value)}
                        className="h-9 w-full rounded-md border border-black/[0.12] bg-white px-2.5 text-[13px] outline-none"
                      >
                        <option value="">Select addon category...</option>
                        {categories.map((c, idx) => (
                          <option key={String(c.id ?? idx)} value={String(c.id ?? "")}>
                            #{String(c.id ?? "?")} — {String(c.title ?? "Untitled")}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="number"
                        value={categoryId}
                        onChange={(e) => setCategoryId(e.target.value)}
                        placeholder="Addon category ID"
                        className="h-9 w-full rounded-md border border-black/[0.12] bg-white px-2.5 font-mono text-[13px] outline-none"
                      />
                    )}
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between gap-3 rounded-lg border border-black/[0.08] bg-[#fafafa] px-3 py-2.5">
                <label className="flex cursor-pointer items-center gap-2 font-mono text-[12px] font-medium text-[#171717]">
                  <input
                    type="checkbox"
                    checked={enableQtyOption}
                    onChange={(e) => setEnableQtyOption(e.target.checked)}
                    className="h-4 w-4 rounded border-black/20"
                  />
                  quantity_option
                </label>
                <button
                  type="button"
                  role="switch"
                  aria-checked={qtyOption}
                  disabled={!enableQtyOption}
                  onClick={() => setQtyOption(!qtyOption)}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                    qtyOption ? "bg-[#171717]" : "bg-[#d4d4d8]"
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                      qtyOption ? "translate-x-[18px]" : "translate-x-[3px]"
                    }`}
                  />
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {(
                [
                  {
                    key: "is_featured",
                    enabled: enableFeatured,
                    setEnabled: setEnableFeatured,
                    value: isFeatured,
                    setValue: setIsFeatured,
                  },
                  {
                    key: "is_catering",
                    enabled: enableCatering,
                    setEnabled: setEnableCatering,
                    value: isCatering,
                    setValue: setIsCatering,
                  },
                  {
                    key: "is_active",
                    enabled: enableActive,
                    setEnabled: setEnableActive,
                    value: isActive,
                    setValue: setIsActive,
                  },
                ] as const
              ).map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-3 rounded-lg border border-black/[0.08] bg-[#fafafa] px-3 py-2.5"
                >
                  <label className="flex cursor-pointer items-center gap-2 font-mono text-[12px] font-medium text-[#171717]">
                    <input
                      type="checkbox"
                      checked={item.enabled}
                      onChange={(e) => item.setEnabled(e.target.checked)}
                      className="h-4 w-4 rounded border-black/20"
                    />
                    {item.key}
                  </label>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={item.value}
                    disabled={!item.enabled}
                    onClick={() => item.setValue(!item.value)}
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                      item.value ? "bg-[#171717]" : "bg-[#d4d4d8]"
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                        item.value ? "translate-x-[18px]" : "translate-x-[3px]"
                      }`}
                    />
                  </button>
                </div>
              ))}

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-lg border border-black/[0.08] bg-[#fafafa] p-3">
                  <label className="flex cursor-pointer items-center gap-2 font-mono text-[12px] font-medium text-[#171717]">
                    <input
                      type="checkbox"
                      checked={enableNumItems}
                      onChange={(e) => setEnableNumItems(e.target.checked)}
                      className="h-4 w-4 rounded border-black/20"
                    />
                    number_of_items
                  </label>
                  <input
                    type="number"
                    disabled={!enableNumItems}
                    value={numItems}
                    onChange={(e) => setNumItems(Number(e.target.value || 0))}
                    className="mt-2 h-8 w-full rounded-md border border-black/[0.12] bg-white px-2.5 font-mono text-[12px] disabled:opacity-40"
                  />
                </div>
                <div className="rounded-lg border border-black/[0.08] bg-[#fafafa] p-3">
                  <label className="flex cursor-pointer items-center gap-2 font-mono text-[12px] font-medium text-[#171717]">
                    <input
                      type="checkbox"
                      checked={enableOrdering}
                      onChange={(e) => setEnableOrdering(e.target.checked)}
                      className="h-4 w-4 rounded border-black/20"
                    />
                    ordering_number
                  </label>
                  <input
                    type="number"
                    disabled={!enableOrdering}
                    value={orderingNumber}
                    onChange={(e) => setOrderingNumber(Number(e.target.value || 0))}
                    className="mt-2 h-8 w-full rounded-md border border-black/[0.12] bg-white px-2.5 font-mono text-[12px] disabled:opacity-40"
                  />
                </div>
              </div>

              <div className="rounded-lg border border-black/[0.08] bg-[#fafafa] p-3">
                <label className="flex cursor-pointer items-center gap-2 font-mono text-[12px] font-medium text-[#171717]">
                  <input
                    type="checkbox"
                    checked={enableDescription}
                    onChange={(e) => setEnableDescription(e.target.checked)}
                    className="h-4 w-4 rounded border-black/20"
                  />
                  description
                </label>
                <textarea
                  rows={2}
                  disabled={!enableDescription}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-2 w-full rounded-md border border-black/[0.12] bg-white px-2.5 py-1.5 text-[12px] disabled:opacity-40"
                />
              </div>
            </div>
          )}

          {validationError && (
            <p className="text-[12px] text-[#dc2626]">{validationError}</p>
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
            type="button"
            onClick={handleSubmit}
            disabled={saving}
            className="h-9 rounded-lg bg-[#171717] px-3.5 text-[13px] font-medium text-white hover:bg-[#2a2a2a] disabled:opacity-60"
          >
            {saving ? "Applying PATCH..." : `Apply to ${count} records`}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
