# Everest Maya Menu Manager

A single Next.js (App Router, TypeScript, Tailwind CSS) bulk API management tool for managing restaurant menu categories, food items, addon categories, addon options, and published menu items through an existing REST API.

All external API calls are proxied through server-side Next.js Route Handlers under `src/app/api/`. Your JWT Bearer token is never exposed to browser JavaScript, `localStorage`, `sessionStorage`, or history logs.

## Running locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`, go to **API Settings**, and configure:
- **API Base URL** (default: `https://api-test.everestmaya.com`)
- **Environment name** (e.g. `Staging`)
- **JWT Token** (stored server-side in `.data/config.json` with mode `0600`, gitignored)

Alternatively, provide environment variables instead of saving a token to disk:

```bash
MENU_API_BASE_URL=https://api-test.everestmaya.com
MENU_API_ENV=Staging
MENU_API_TOKEN=your_jwt_token_here
```

## Implemented endpoints

| Section | GET | POST | Content-Type |
| --- | --- | --- | --- |
| Menu Categories | `/menu/categories/?query=&sort=asc&offset=0&limit=50` | `/menu/categories/` | `application/json` |
| Food Items | `/menu/items/?offset=0&limit=20` | `/menu/items/` | `multipart/form-data` |
| Addon Categories | `/menu/addon-categories/?sort=asc&offset=0&limit=20` | `/menu/addon-categories/` | `application/json` |
| Addon Options | Nested options from `/menu/item-location/` (no standalone GET invented) | `/menu/addons/` | `multipart/form-data` |
| Publish Menu Items | `/menu/item-location/?query=&ordering=title&location_id=1&limit=500&offset=0&category_id=` | `/menu/item-location/` | `multipart/form-data` |
| Published Item Detail | `/menu/item-location/{id}/` | — | — |

## Notes on unverified schemas

- **Addon Options (`POST /menu/addons/`)**: Exact required request fields and a standalone `GET /menu/addons/` endpoint were not supplied in the specification. Confirm the live API response using the built-in response viewer.
- **Publish Menu Items (`POST /menu/item-location/`)**: Use the `addon_categories_id encoding` selector on the Bulk Create tab (`repeated`, `json`, or `brackets`) to verify which multipart encoding your API expects.
