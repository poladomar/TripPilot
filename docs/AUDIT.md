# TripPilot coursework audit

The audit started from commit `0b2e439` in the existing repository. The inventory covered App Router pages and layouts, reusable components, Prisma models and migrations, server actions, provider clients, styles, assets, test runners and project documentation. The baseline already provided private trips, persistent sessions, city autocomplete, a date-range picker, editable activities, expenses, maps and a packing checklist.

| Area | Finding | Changes |
| --- | --- | --- |
| Navigation and rendering | The root header always rendered guest actions. Destination favorites already required a session read. | Session-aware navigation streams outside the prerendered public shell. |
| Editing and regeneration | Destination edits preserved activities from the old city without asking. Shortened date ranges cascaded immediately. Regeneration removed manually edited and completed activities. | Provenance, review controls, transactional changes and reversible itinerary updates. |
| Dates | The shared date range helper used UTC calendar arithmetic. The dashboard classified trips using the current UTC day. | ISO date-only storage, inclusive range tests and dashboard classification in the traveler’s timezone. |
| Budgets | Only trip-currency expenses were stored. Currency changes with monetary records were blocked and the chart excluded spending dates. | Original amounts and reference rates alongside converted integer values, allocations, charts and export. |
| Provider resilience | Public travel reads shared one allowance. Authentication trusted a forwarded IP header without a trusted proxy setting. Cache entries accumulated and malformed cached values prevented a refresh. | Distinct authenticated, anonymous and provider limits, explicit proxy configuration and bounded cache work. |
| Planning and maps | Initial trips used generic suggestions. Map filters recreated Leaflet and no route preview existed. | Validated place listings and weather with a local fallback, stable markers and estimates with optional road geometry. |
| Weather | Forecast fields lacked sunrise and sunset. Providers can only supply a limited forecast window. | Dated weather and daylight fields plus conditional planning and packing suggestions. |
| Security | Password hashing, cookie flags and ownership checks were present. Malformed stored hashes could throw, and users could not manage active sessions. | Hash validation, session management and expiry checks for private and shared routes. |
| Accessibility | Existing tests covered the public forms and planning flow at two browser sizes. Private workspaces needed explicit verification. | Private view axe checks, calendar and menu keyboard checks, and nine public layout widths. |
| Documentation | Several documents described only the initial implementation. The report needed application evidence and distributable formats. | Updated technical documentation, a separate reproducible demo and report scripts. |

The branch uses additive SQLite migrations. The existing database and its records are outside the automated test and demonstration setup. Live services are evaluated separately from deterministic tests. See [testing](TESTING.md) and the [requirements matrix](REQUIREMENTS_MATRIX.md) for verification and remaining limitations.
