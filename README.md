# TripPilot — Smart Travel Planner

TripPilot is a local-first travel planning web application for Web Development and User Experience coursework. It brings destination discovery, private trips, day-by-day planning, maps, expense tracking and packing checklists into one workspace.

## Run locally

Use Node.js 24 LTS and npm. From the directory containing this README, run these PowerShell commands.

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd ci
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run dev
```

Open [TripPilot on localhost](http://localhost:3000) and create an account. Search for `Bar` in the wizard, set a three-day range, and review the plan before saving. For sample data in a separate database, follow the [demo setup](docs/DEMO.md).

When upgrading an existing checkout, stop the server first so Prisma can replace its client engine on Windows. Back up your SQLite database and run `npm.cmd ci` and `npm.cmd run db:migrate` with the existing `.env`. The added migration preserves trips, activities and session tokens.

```powershell
npm.cmd run build
npm.cmd start
```

On macOS or Linux, use `cp` and `npm` in place of `Copy-Item` and `npm.cmd`.

## Features and architecture

- Discover and compare 23 curated destinations. City search uses a 957-city GeoNames index and live geocoding. Both city fields in the planner support keyboard selection and the calendar validates inclusive dates.
- Create private trips and review changes involving the destination, removed dates or currency. Generate day plans from available attractions, record personal notes, lock activities and rearrange them with drag or move controls.
- Explore an interactive map, save places, compare proposed activity orders and use distance estimates or optional OSRM routing. See supported weather forecasts and add weather-related packing items.
- Track planned and actual expenses, allocate category budgets and convert supported currencies. Export the itinerary, expenses and checklist to PDF, CSV, ICS or a print view. Share selected sections with a revocable read-only link.
- Manage profile details, password, preferred currency and timezone, and active account sessions. The dashboard shows upcoming and archived trips, favorites, progress and expense charts.
- Next.js App Router, React, TypeScript, Tailwind CSS, a customized shadcn/ui button primitive, Prisma, SQLite, Leaflet, Recharts and Lucide.

| Directory | Contents |
| --- | --- |
| `app/` | App Router pages, layouts, metadata and API handlers |
| `components/` | Shared controls, travel planning screens, maps and charts |
| `lib/` | Authentication, Zod schemas, trip and money rules, providers and catalog |
| `prisma/` | SQLite schema, migrations and catalog seed |
| `tests/` | Vitest, Playwright and separate live provider checks |
| `scripts/` | Local demo seed and coursework report tools |

Adjust the curated entries in `lib/catalog.json` and the descriptions in `lib/catalog-details.ts`. New photos need compatible reuse terms, an entry in the photo credits and alternative text when they communicate content. `app/globals.css` contains the color and typography variables. See the [architecture](docs/ARCHITECTURE.md) and [database design](docs/DATABASE.md).

## Configuration

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Defaults to `file:./trippilot.db`, relative to the Prisma schema. Keep the database on persistent local storage. |
| `SITE_URL` | Public origin used for metadata and the session cookie’s HTTPS policy. The local default is `http://localhost:3000`. |
| `NEXT_PUBLIC_MAP_TILES` | Optional public OpenStreetMap-compatible tile URL template. Update the attribution if the provider requires it. |
| `TRUST_PROXY_HOPS` | Trusted hop count for forwarded client IPs, normally unset for local use. |
| `OSRM_WALKING_URL`, `OSRM_CYCLING_URL`, `OSRM_DRIVING_URL` | Optional server-side URLs for profile-specific routing instances. |
| `TRIPPILOT_BROWSER` | Optional browser executable path for Playwright. |

Network access is required for live weather, search, attractions, rates and map tiles. Travel data services run through the backend, while the browser requests attributed map tiles. See [provider documentation](docs/API.md) and [security considerations](docs/SECURITY.md).

## Verify and test

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
npx.cmd playwright install chromium
npm.cmd run test:e2e
```

Playwright tests the production build and uses its own SQLite database. See the [executed checks](docs/TESTING.md), [coursework report](docs/COURSEWORK.md), [requirements matrix](docs/REQUIREMENTS_MATRIX.md) and [defence walkthrough](docs/DEFENCE.md).

If the database engine fails to load on Windows, stop other TripPilot servers in the same checkout and rerun `npm.cmd ci`. If localhost port 3000 is occupied, stop its server or set a different `SITE_URL` and pass the same port to `npm.cmd run dev -- --port <port>`. A provider error can be diagnosed separately with `node tests/smoke-live.cjs` after building.

## Known limitations

Trips support up to 30 days. Exchange rates are references applicable to the recorded conversion date. Forecasts are limited to the provider’s available dates. Attraction hours, admission, reservations and visa rules require independent confirmation. Public endpoints may throttle requests, and map tiles need network access. Straight-line estimates remain available without a routing server. Public transit routing and collaborative editing are outside the current feature set. SQLite and per-process limits suit a single-instance demonstration. The core has no paid service or AI key requirement.
