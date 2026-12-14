# Coursework upgrade progress

Branch `feature/trippilot-coursework-upgrade`, based on `0b2e439`.

- [x] Inventory routes, components, models, existing behavior and verification commands.
- [x] Review priority defects and create the audit and plan.
- [x] Apply additive schema changes and strengthen sessions, navigation and provider limits.
- [x] Implement trip edit review, destination-aware scheduling, safe regeneration and route optimization.
- [x] Expand budget management, weather planning, exports, sharing and destination discovery.
- [x] Polish the dashboard and responsive workflows.
- [x] Finish end-to-end reruns, production evidence and independent live checks.
- [x] Refresh technical documentation, record results and prepare the report and defence material.

## Remaining verification outside coursework automation

Human usability testing is ready to run with the moderation plan. Road routing requires a configured OSRM server. Mobile Lighthouse performance varied across local runs, and the Prisma CLI advisories remain open.

## Verification

The production build, ESLint, TypeScript, 20 Vitest tests and 14 Playwright tests passed. The demonstration reopened a saved trip after a production restart. Live geocoding, weather, attractions and FX each returned valid responses. See the [verification record](TESTING.md) and [requirements matrix](REQUIREMENTS_MATRIX.md).
