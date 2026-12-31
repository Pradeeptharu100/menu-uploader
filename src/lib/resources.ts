import type { ResourceKey } from "@/lib/types";

export interface ResourceConfig {
  key: ResourceKey;
  label: string;
  singular: string;
  postEndpoint: string;
  getEndpoint: string | null;
  contentType: "application/json" | "multipart/form-data";
  supportsImage: boolean;
  description: string;
  schemaNote?: string;
  sampleJson: Record<string, unknown>[];
}

export const RESOURCE_CONFIGS: Record<ResourceKey, ResourceConfig> = {
  categories: {
    key: "categories",
    label: "Menu Categories",
    singular: "category",
    postEndpoint: "/menu/categories/",
    getEndpoint: "/menu/categories/",
    contentType: "application/json",
    supportsImage: false,
    description:
      "Create and inspect restaurant menu categories. Paste a JSON array to POST each category individually.",
    sampleJson: [
      {
        title: "APPETIZERS",
        is_featured: true,
        number_of_items: 6,
        is_catering: true,
        is_active: true,
        description: "",
        ordering_number: 1,
      },
      {
        title: "MAIN COURSE",
        is_featured: false,
        number_of_items: 10,
        is_catering: true,
        is_active: true,
        description: "",
        ordering_number: 2,
      },
    ],
  },
  items: {
    key: "items",
    label: "Food Items",
    singular: "food item",
    postEndpoint: "/menu/items/",
    getEndpoint: "/menu/items/",
    contentType: "multipart/form-data",
    supportsImage: true,
    description:
      "Create food items with optional image uploads. Each object is sent separately as multipart/form-data.",
    schemaNote:
      "Empty or omitted image values are skipped automatically so invalid image fields are never sent.",
    sampleJson: [
      {
        title: "Vegetable Samosas",
        item_categories_id: 45,
      },
      {
        title: "Samosa Chaat",
        item_categories_id: 45,
      },
    ],
  },
  "addon-categories": {
    key: "addon-categories",
    label: "Addon Categories",
    singular: "addon category",
    postEndpoint: "/menu/addon-categories/",
    getEndpoint: "/menu/addon-categories/",
    contentType: "application/json",
    supportsImage: false,
    description:
      "Manage modifier groups such as sizes, spice levels, or additional toppings.",
    sampleJson: [
      {
        title: "Select size",
        maximum_order: 2,
        minimum_requirements: 1,
        select_type: "SINGLE",
        parent_addon: [],
      },
      {
        title: "Additional toppings",
        maximum_order: 5,
        minimum_requirements: 0,
        select_type: "MULTIPLE",
        parent_addon: [],
      },
    ],
  },
  addons: {
    key: "addons",
    label: "Addon Options",
    singular: "addon option",
    postEndpoint: "/menu/addons/",
    getEndpoint: null,
    contentType: "multipart/form-data",
    supportsImage: true,
    description:
      "Create addon options inside existing addon categories using multipart/form-data.",
    schemaNote:
      "Exact POST field schema and a standalone GET /menu/addons/ endpoint were not provided in the API docs. Verify fields against your live API response. Existing options can be inspected from published item details.",
    sampleJson: [
      {
        title: "Extra Paneer",
        price: "2.50",
        description: "",
        addon_category: 30,
        quantity_option: false,
        max_quantity: 0,
        min_quantity: 0,
      },
      {
        title: "Extra Chicken",
        price: "3.00",
        description: "",
        addon_category: 30,
        quantity_option: false,
        max_quantity: 0,
        min_quantity: 0,
      },
    ],
  },
  "item-location": {
    key: "item-location",
    label: "Publish Menu Items",
    singular: "published item",
    postEndpoint: "/menu/item-location/",
    getEndpoint: "/menu/item-location/",
    contentType: "multipart/form-data",
    supportsImage: false,
    description:
      "Publish food items to a restaurant location with price, description, availability, and addon categories.",
    schemaNote:
      "Choose how addon_categories_id is encoded in multipart/form-data (repeated keys, JSON string, or bracket keys) to match your API server.",
    sampleJson: [
      {
        price: 60,
        description:
          "Chopped samosas (pastry turnovers stuffed w/ potatoes, peas, cumin & spices) with yogurt and chutney.",
        is_available: true,
        location_id: 1,
        item_id: 327,
        addon_categories_id: [22, 6, 16],
      },
      {
        price: 30,
        description:
          "Pastry turnovers stuffed with potatoes, peas, cumin, and spices.",
        is_available: true,
        location_id: 1,
        item_id: 328,
        addon_categories_id: [],
      },
    ],
  },
};

export function getRecordTitle(
  resource: ResourceKey,
  record: Record<string, unknown>,
  fallbackIndex?: number
): string {
  const candidates =
    resource === "item-location"
      ? [
          record.item_title,
          (record.item as Record<string, unknown> | undefined)?.title,
          record.title,
          record.item_id != null ? `Item #${record.item_id}` : null,
        ]
      : [record.title, record.name, record.slug];

  for (const c of candidates) {
    if (typeof c === "string" && c.trim()) return c.trim();
  }
  return fallbackIndex != null ? `Record ${fallbackIndex + 1}` : "Untitled";
}

export function getRecordId(record: Record<string, unknown>): string | number | null {
  if (typeof record.id === "number" || typeof record.id === "string") return record.id;
  if (record.data && typeof record.data === "object") {
    const inner = record.data as Record<string, unknown>;
    if (typeof inner.id === "number" || typeof inner.id === "string") return inner.id;
  }
  return null;
}

export function getDuplicateKey(
  resource: ResourceKey,
  record: Record<string, unknown>
): string | null {
  if (resource === "item-location") {
    const itemId =
      record.item_id ?? (record.item as Record<string, unknown> | undefined)?.id;
    const locId = record.location_id ?? record.location;
    if (itemId != null && locId != null) {
      return `loc:${String(locId)}|item:${String(itemId)}`;
    }
    const title = getRecordTitle(resource, record).toLowerCase().trim();
    return title ? title : null;
  }
  if (resource === "addons") {
    const title = getRecordTitle(resource, record).toLowerCase().trim();
    const cat = record.addon_category ?? "";
    return title ? `cat:${String(cat)}|title:${title}` : null;
  }
  const rawTitle = record.title ?? record.name;
  if (typeof rawTitle === "string" && rawTitle.trim()) {
    return rawTitle.trim().toLowerCase();
  }
  return null;
}

export function validateRecord(
  resource: ResourceKey,
  record: unknown
): string[] {
  const errors: string[] = [];
  if (!record || typeof record !== "object" || Array.isArray(record)) {
    return ["Expected a JSON object"];
  }
  const obj = record as Record<string, unknown>;

  if (resource === "categories") {
    if (typeof obj.title !== "string" || !obj.title.trim()) {
      errors.push("Missing title");
    }
  }

  if (resource === "items") {
    if (typeof obj.title !== "string" || !obj.title.trim()) {
      errors.push("Missing title");
    }
    if (
      obj.item_categories_id === undefined ||
      obj.item_categories_id === null ||
      obj.item_categories_id === ""
    ) {
      errors.push("Missing item_categories_id");
    }
  }

  if (resource === "addon-categories") {
    if (typeof obj.title !== "string" || !obj.title.trim()) {
      errors.push("Missing title");
    }
    if (
      obj.select_type !== undefined &&
      obj.select_type !== "SINGLE" &&
      obj.select_type !== "MULTIPLE"
    ) {
      errors.push('select_type should be "SINGLE" or "MULTIPLE"');
    }
  }

  if (resource === "addons") {
    if (typeof obj.title !== "string" || !obj.title.trim()) {
      errors.push("Missing title");
    }
    if (obj.price === undefined || obj.price === null || obj.price === "") {
      errors.push("Missing price");
    } else if (Number.isNaN(Number(obj.price)) || Number(obj.price) < 0) {
      errors.push("Invalid price");
    }
    if (
      obj.addon_category === undefined ||
      obj.addon_category === null ||
      obj.addon_category === ""
    ) {
      errors.push("Missing addon_category ID");
    }
  }

  if (resource === "item-location") {
    if (obj.price === undefined || obj.price === null || obj.price === "") {
      errors.push("Missing price");
    } else if (Number.isNaN(Number(obj.price)) || Number(obj.price) < 0) {
      errors.push("Invalid price");
    }
    if (obj.location_id === undefined || obj.location_id === null || obj.location_id === "") {
      errors.push("Missing location_id");
    }
    if (obj.item_id === undefined || obj.item_id === null || obj.item_id === "") {
      errors.push("Missing item_id");
    }
    if (
      obj.addon_categories_id !== undefined &&
      !Array.isArray(obj.addon_categories_id)
    ) {
      errors.push("addon_categories_id must be an array of IDs");
    }
  }

  return errors;
}

export function formatShortDate(value: unknown): string {
  if (typeof value !== "string" || !value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatDateTime(value: unknown): string {
  if (typeof value !== "string" || !value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}
