# TripPilot — Smart Travel Planner

TripPilot is a local-first travel planning web application for Web Development and User Experience coursework. It brings destination discovery, private trips, day-by-day planning, maps, expense tracking and packing checklists into one workspace.

## Run locally

Use Node.js 24 LTS and npm. From the directory containing this README, run these PowerShell commands.

```powershell
Copy-Item .env.example .env
npm.cmd ci
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run dev
```

Open [http://localhost:3000](http://localhost:3000) and create an account. Try typing `Bar` in the trip wizard, then set a three-day range and change the travel style to see the itinerary preview update. Stop the development server before building and running in production mode.

```powershell
npm.cmd run build
npm.cmd start
```

On macOS or Linux, use `cp` and `npm` in place of `Copy-Item` and `npm.cmd`.

## Features and architecture

- Discover curated destinations by interest and region. Search with keyboard-friendly city prefixes backed by a 957-city local GeoNames index and live Open-Meteo results.
- Create a private account and manage your profile, password and sessions.
- Plan a trip in three steps with a live first-day itinerary and per-traveler daily budget preview. Extending an existing trip adds activities for the new dates and preserves notes for retained dates.
- Edit and move activities, record personal notes, save map places, and manage planned and actual expenses and checklist items.
- See destination weather, interactive maps with attribution, currency conversions and spending charts.
- Next.js App Router, React, TypeScript, Tailwind CSS, a customized shadcn/ui button primitive, Prisma, SQLite, Leaflet, Recharts and Lucide.

`app/` owns routes and rendering, `components/` holds reusable UI, and `lib/` contains authentication, validation, business rules and provider clients. Prisma’s SQLite database contains users and sessions, private trip records, curated destinations and a provider cache. See the [architecture](docs/ARCHITECTURE.md) and [database](docs/DATABASE.md).

## Configuration

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Defaults to `file:./trippilot.db`, relative to the Prisma schema. Keep the database on persistent local storage. |
| `SITE_URL` | Public origin used for metadata and the session cookie’s HTTPS policy. The local default is `http://localhost:3000`. |
| `NEXT_PUBLIC_MAP_TILES` | Optional public OpenStreetMap-compatible tile URL template. Update the attribution if the provider requires it. |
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

Playwright tests the production build and uses its own SQLite database. See [testing notes](docs/TESTING.md) and the [coursework report](docs/COURSEWORK.md).

## Known limitations

The planner supports up to 30 days per trip. Currency conversion applies reference rates for manual entry, and stored expenses use the trip’s currency. Forecasts appear only for dates returned by Open-Meteo. Activity durations are suggestions and attraction opening hours, admissions and availability need independent confirmation. Public providers may throttle or return incomplete data. TripPilot does not calculate routes or provide visa advice. SQLite and the per-process request limiter are designed for a single-instance classroom demonstration. No AI or paid services are required.
