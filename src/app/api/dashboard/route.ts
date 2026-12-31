import { NextResponse } from "next/server";
import {
  callExternalApi,
  normalizeResponseList,
} from "@/lib/server/external-api";
import { getEffectiveSettings, readHistory } from "@/lib/server/store";
import type { DashboardSummary } from "@/lib/types";

export async function GET() {
  const settings = await getEffectiveSettings();
  const history = await readHistory();

  if (!settings.jwtToken) {
    const summary: DashboardSummary = {
      configured: false,
      baseUrl: settings.baseUrl,
      environment: settings.environment,
      connectionStatus: "not_configured",
      connectionMessage: "Add your JWT token in API Settings to connect.",
      counts: {
        categories: null,
        items: null,
        addonCategories: null,
        publishedItems: null,
        addonOptionsObserved: null,
      },
      errors: {},
      recentHistory: history.slice(0, 10),
    };
    return NextResponse.json(summary);
  }

  const [catRes, itemRes, addonCatRes, pubRes] = await Promise.all([
    callExternalApi({
      method: "GET",
      endpoint: "/menu/categories/?query=&sort=asc&offset=0&limit=50",
      resource: "categories",
      logHistory: false,
    }),
    callExternalApi({
      method: "GET",
      endpoint: "/menu/items/?offset=0&limit=20",
      resource: "items",
      logHistory: false,
    }),
    callExternalApi({
      method: "GET",
      endpoint: "/menu/addon-categories/?sort=asc&offset=0&limit=20",
      resource: "addon-categories",
      logHistory: false,
    }),
    callExternalApi({
      method: "GET",
      endpoint: "/menu/item-location/?query=&ordering=title&limit=500&offset=0",
      resource: "item-location",
      logHistory: false,
    }),
  ]);

  const errors: Record<string, string> = {};
  if (!catRes.ok) errors.categories = catRes.error || catRes.message;
  if (!itemRes.ok) errors.items = itemRes.error || itemRes.message;
  if (!addonCatRes.ok) errors.addonCategories = addonCatRes.error || addonCatRes.message;
  if (!pubRes.ok) errors.publishedItems = pubRes.error || pubRes.message;

  const catList = catRes.ok ? normalizeResponseList(catRes.data) : null;
  const itemList = itemRes.ok ? normalizeResponseList(itemRes.data) : null;
  const addonCatList = addonCatRes.ok ? normalizeResponseList(addonCatRes.data) : null;
  const pubList = pubRes.ok ? normalizeResponseList(pubRes.data) : null;

  // Count distinct nested addon options only if actually present in API responses
  const observedOptionIds = new Set<string>();
  let sawAnyAddonsArray = false;
  for (const list of [addonCatList, pubList]) {
    if (!list) continue;
    for (const row of list.items) {
      if (Array.isArray(row.addons)) {
        sawAnyAddonsArray = true;
        for (const opt of row.addons) {
          if (opt && typeof opt === "object" && (opt as Record<string, unknown>).id != null) {
            observedOptionIds.add(String((opt as Record<string, unknown>).id));
          }
        }
      }
      if (Array.isArray(row.addon_categories)) {
        for (const ac of row.addon_categories) {
          if (ac && typeof ac === "object" && Array.isArray((ac as Record<string, unknown>).addons)) {
            sawAnyAddonsArray = true;
            for (const opt of (ac as Record<string, unknown>).addons as unknown[]) {
              if (opt && typeof opt === "object" && (opt as Record<string, unknown>).id != null) {
                observedOptionIds.add(String((opt as Record<string, unknown>).id));
              }
            }
          }
        }
      }
    }
  }

  const anyOk = catRes.ok || itemRes.ok || addonCatRes.ok || pubRes.ok;
  const summary: DashboardSummary = {
    configured: true,
    baseUrl: settings.baseUrl,
    environment: settings.environment,
    connectionStatus: anyOk ? "connected" : "error",
    connectionMessage: anyOk
      ? `Connected to ${settings.environment}`
      : catRes.error || "Unable to reach external API",
    counts: {
      categories: catList ? catList.total : null,
      items: itemList ? itemList.total : null,
      addonCategories: addonCatList ? addonCatList.total : null,
      publishedItems: pubList ? pubList.total : null,
      addonOptionsObserved: sawAnyAddonsArray ? observedOptionIds.size : null,
    },
    errors,
    recentHistory: history.slice(0, 10),
  };

  return NextResponse.json(summary);
}
