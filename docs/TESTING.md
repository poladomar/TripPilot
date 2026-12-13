# Testing

Run `npm test`, `npm run lint`, `npm run typecheck` and `npm run build` from the project directory. Install the Playwright browser with `npx playwright install chromium`, then run `npm run test:e2e`.

Unit tests exercise calendar ranges, itinerary suggestions, packing suggestions, money arithmetic, provider failures and validated cache use. Browser tests run on desktop and a mobile viewport against the production server at port 3111. They exercise the real database and server sessions using an isolated database file. Browser tests simulate third-party outages for repeatable results. Accessibility checks use axe on the landing and registration pages. Automated coverage is limited to the pages and interaction states exercised by the suite.

For a live integration check, run `node tests/smoke-live.cjs` after building. The smoke check starts a separate local server and requires outbound network access.

## Executed on 7 December 2026

| Check | Result |
| --- | --- |
| Initial SQLite migration and seed | Applied successfully. Six curated destinations seeded. |
| Vitest | 9 tests passed across 3 files. |
| Playwright | 6 tests passed across desktop Chromium and Pixel 7 emulation using Microsoft Edge. |
| axe | No violations in the checked WCAG A and AA rules on the landing and registration pages in either viewport. |
| ESLint and TypeScript | Both completed successfully. |
| Next.js production build | Completed successfully. |
| Production restart | A signed-in browser reopened its saved trip after the server restarted against the same SQLite file. |
| Live production endpoints | Geocoding, weather, attractions and currency each returned HTTP 200 with validated responses against an empty cache. |
| Map tiles | The OpenStreetMap tile endpoint returned HTTP 200 for a live sample, and the browser suite verified Leaflet zoom controls and the destination marker. |

The browser suite uses simulated provider outages for repeatable results. The restart check opened the saved trip through the browser before and after the production process was replaced.

A separate `--repeat-each=2` run on one server reached the per-minute authentication limit during the second mobile pass. The ordinary suite starts a fresh server and database for each invocation.

## City search and trip dates follow-up

The original wizard kept today's end date after the start moved into the future and accepted the inverted range until submission. The follow-up verified that the date fields stay in sync, invalid ranges are blocked on the dates step, and extending a trip generates activities for new dates while keeping notes on retained dates.

| Check | Result |
| --- | --- |
| Vitest | 13 tests passed across 4 files. |
| Playwright | 10 tests passed across desktop and Pixel 7 emulation, including city selection, provider fallback, date bounds and live preview. |
| ESLint, TypeScript and production build | All completed successfully. |
| Live city prefix | Production `/api/travel?type=search&q=Barc` returned HTTP 200 with Barcelona and other matching prefixes. |
