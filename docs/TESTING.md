# Testing

## Reproduce the checks

Run the following PowerShell commands in a checkout with Node.js 24 and a local `.env`. Playwright starts the production build on port 3111 and creates an isolated SQLite file. The runner applies checked-in migrations and clears the test file when it exits. Browser tests seed deterministic public provider fixtures, simulate network outages and use real server actions and sessions. The live smoke check uses an isolated server on port 3101 and needs outbound network access.

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
npx.cmd playwright install chromium
npm.cmd run test:e2e
node tests/smoke-live.cjs
```

## Executed on 14 December 2026

| Check | Result and coverage |
| --- | --- |
| Installation and migration | `npm.cmd ci` succeeded on Windows with Node.js 24.21.0. Prisma applied both migrations to an isolated fresh database. The legacy-record test preserved an existing activity and session. The separately seeded demo database also started successfully. |
| Vitest | 20 tests passed across 5 files. Coverage includes date bounds and leap days, city prefix search, data preservation, provider timeouts and validation, money, schedules, route anchors and calendar output. |
| Playwright | 14 tests passed, with 7 in desktop Chromium and 7 in Pixel 7 emulation. The final run took 1.1 minutes. |
| ESLint and TypeScript | Both completed successfully. |
| Development startup | The homepage and registration each returned HTTP 200 on the isolated development server. |
| Next.js build | Production Webpack build completed. The build processed 44 static and partially prerendered paths with dynamic API handlers and request-time private content. |
| Live endpoints | Geocoding, weather, attractions and currency each returned HTTP 200 with a validated response against an isolated database. |
| Production restart | A signed-in browser reopened a saved trip and downloaded its PDF after restarting the server with the same demo database. |
| Coursework report | 2,638 words including references and captions, with 13 embedded figures. The 15-page PDF rendered in the Windows PDF reader. |

The axe scans reported no violations on the tested views. The browser suite verifies registration, sessions, protected routes, date selection, itinerary edits and permissions, expense changes, PDF/CSV/ICS, maps, share settings and profile changes. The desktop suite checks public screens at 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920 pixels. The demonstration capture also checks the dashboard, private trip and profile at those widths and uses a dark-mode iPhone viewport for the report. Automated checks and emulation have limited coverage of assistive technology and hardware. See the [participant testing plan](USABILITY_TESTING.md).

## Lighthouse

Lighthouse 13.8.0 audited the local production homepage, with the same `SITE_URL` at build and runtime. These are point-in-time measurements in the local environment, with Chromium and no signed-in state.

| Profile | Performance | Accessibility | Best practices | SEO |
| --- | ---: | ---: | ---: | ---: |
| Mobile, two runs | 84–94 | 100 | 100 | 100 |
| Desktop | 100 | 100 | 100 | 100 |

To repeat mobile measurements, start the production server with the same origin configured at build time and run `npx.cmd lighthouse@13.8.0 http://localhost:3000/ --chrome-flags="--headless"`. Add `--preset=desktop` for the desktop profile. Set `CHROME_PATH` to an installed Chromium executable if Lighthouse cannot locate Chrome. Results depend on the machine, site origin and browser load.

## Verification limits

- The tests use isolated SQLite files. Existing user records were kept outside verification and demonstration runs.
- The demo and browser suite exercise Leaflet controls, markers and straight-line estimates. Road geometry requires a profile-specific OSRM server to be configured and was outside the local provider run.
- The live attraction check returned listings for Lisbon. The screenshot run for Barcelona used the planner’s fallback suggestions when the live listing was unavailable within the workflow.
- `npm.cmd audit` reported four high-severity entries in the Prisma 6 CLI/configuration dependency chain, including `deepmerge-ts` and `effect`. The same report appeared with `--omit=dev`. npm recommends a breaking Prisma 7 upgrade, which has not been applied to this schema. [deepmerge-ts advisory](https://github.com/advisories/GHSA-ggr8-5vv4-36mx) · [Effect advisory](https://github.com/advisories/GHSA-7589-6fvf-x4pw)
