# TripPilot — Smart Travel Planner

Transport and Telecommunication Institute

Web Development and User Experience · UFCE4W-30-2

Coursework Report

Student Polad Omar

Group 4403BDA

Programme Computer Science

Academic year 2026/2027

Riga, 2026

## 1. Introduction

TripPilot is a web application for planning a trip before and during travel. A traveler can discover a destination, choose dates, create a daily plan and manage spending and packing from a private workspace. The project was developed for the Web Development and User Experience module at the Transport and Telecommunication Institute. It demonstrates browser interaction, server processing, persistent data and the integration of public data providers within one application.

The upgrade extends the existing application. It keeps existing accounts and trips and gives the traveler more control over changes that affect their itinerary. A working local installation was an important design constraint. The core workflow can run on one computer with SQLite, and the planner produces a usable schedule if an external service is temporarily unavailable.

## 2. Domain analysis

Travel planning involves several connected decisions. Moving a booking to the next day can affect nearby activities, the route and budget. A map can explain where a place is, while a spreadsheet may be better for checking costs. Using several tools is workable for a short visit, but it takes more effort to keep the information in agreement after changes.

Wanderlog illustrates the value of bringing an itinerary and a map together. Google Maps is a familiar tool for checking places and directions. TripPilot borrows the idea of linking a schedule to its map and focuses on the decisions the traveler can make locally. It is intended for independent travelers, students and small groups who would like a plan they can inspect and edit. Suggested activities are accompanied by their source or identified as general ideas, since a recommendation does not confirm admission or availability. [Wanderlog](https://wanderlog.com/)

## 3. Functional requirements

A guest can search and compare curated destinations and see real weather where available. Registration lets the traveler save favorites and create private trips. The wizard collects destination, departure, dates, party size, budget and preferences. It validates the date range before generating the schedule. The traveler can edit activities, lock appointments, move entries and add notes. The trip editor asks for decisions before changing currency, removing populated dates or switching destinations.

The workspace also provides a day-filtered map, route comparisons, dated expenses, budget allocations and a packing checklist. Export options cover a downloadable PDF, a calendar file, expense CSV and a print view. The owner can create, preview, replace or revoke a read-only sharing link. The share settings distinguish the itinerary from the budget, checklist and private notes.

## 4. Non-functional requirements

The local setup uses Node.js 24 and a lockfile so another student can reproduce the installation. Sensitive information belongs in the database or environment file. Logs and build results are excluded from the repository. The application validates form data on the server and checks who owns each private record. The trip screen should be usable on small phone displays and with a keyboard. Live responses have timeouts and the planner can continue with general suggestions. A visible source label distinguishes information obtained from a provider from local estimates.

## 5. System architecture

Next.js App Router divides the project into pages, layouts, request handlers and Server Actions. A wizard submission is validated, then passed to trip planning rules and a Prisma write. The browser requests travel data from same-origin endpoints. The server validates responses from Open-Meteo, Overpass and Frankfurter before saving them in a cache. Client components handle interactions that need the browser, including map movement, charts, the calendar and dragging.

The code separates the scheduling and currency rules from React. This makes the rules usable from several server actions and makes them easier to test in isolation. Provider calls are made before an itinerary write transaction. That avoids holding a SQLite transaction open while waiting for an HTTP response.

The form submits a proposed edit along with the trip revision that the traveler last saw. The server checks that revision when it writes the new plan. For example, two open browser tabs can both offer to shorten a trip. A revision check helps prevent the second tab from silently replacing a plan that the first tab already modified. Preparing the edit on the server also keeps the currency preview and the save decision tied to the same reference rate.

![Figure 1. Application architecture and request flow.](figures/architecture.png)

## 6. Technology selection and justification

Next.js and React were kept because the same project can handle public page content, private request-time rendering and interactive controls. A separate React SPA and Express API would also work. That arrangement would require a second server setup and more explicit decisions about origins and session cookies. The trade-off with Next.js is the need to understand which code can run in a client component and where request-specific data can be read. TypeScript catches differences between what a component expects and what a query returns. Zod is still necessary when values first come from a request or provider. [Next.js](https://nextjs.org/docs/app) · [React](https://react.dev/learn) · [TypeScript](https://www.typescriptlang.org/docs/)

Tailwind CSS and shared CSS variables support a consistent layout and dark theme. Small reused components provide common field labels, buttons and feedback. A larger component library could offer more ready-made controls, but would add styling and configuration to the existing code. Leaflet was suitable for the tile map because it supports layers, popups and keyboard controls and can use OpenStreetMap-compatible tiles. A proprietary map SDK would simplify some integrations while adding account and usage requirements. [Tailwind CSS](https://tailwindcss.com/docs/styling-with-utility-classes) · [Leaflet](https://leafletjs.com/reference-1.9.4.html)

Prisma provides typed relations and repeatable migrations, which made it practical to extend the existing database without recreating it. Recharts fits the React component model and can show distributions and daily totals. The underlying data is also available as text, so a chart does not have to carry information on its own. Dnd Kit supplies pointer and keyboard sensors alongside move controls that work independently of dragging. PDFKit generates real documents on the server without starting a browser for every download. [Prisma](https://www.prisma.io/docs/orm) · [Recharts](https://recharts.github.io/en-US/) · [Dnd Kit](https://dndkit.com/legacy/guides/accessibility/) · [PDFKit](https://pdfkit.org/docs/getting_started.html)

A deterministic planner was chosen because its suggestions can be explained and tested. A generative model could provide richer descriptions, but would add service configuration and more uncertainty about named places and prices. The rules can show the source of a named stop or offer a general activity when there are few listings. The traveler can replace either type of suggestion directly in the itinerary.

## 7. Database design

SQLite suits the classroom setting because the application needs a single database file and can be installed without provisioning a database server. PostgreSQL would be suitable if several application instances needed to write frequently at the same time. Prisma keeps much of the query code independent of that choice, though a migration to PostgreSQL would still need testing of constraints and deployment behavior. [SQLite](https://www.sqlite.org/whentouse.html)

The main entities are user, session, trip, itinerary day and activity. An expense belongs to a trip. A favorite connects a user with a catalog destination. Packing tasks and saved places have their own relations because they are edited separately. Unique keys prevent duplicate favorites and duplicate dates within a trip. Cascades remove dependent data when a trip or account is deliberately deleted.

The upgrade adds activity origin, start time and locks, as well as expense conversion records and sharing digests. Older activities have uncertain provenance and are kept as manual records during migration. The undo table stores one snapshot per trip and matches it to a revision. This makes it possible to reject an undo operation if another edit would be lost.

An important storage decision is to keep itinerary dates as calendar dates. A day such as 29 February stays the same day when opened on a laptop in a different timezone. An itinerary can store the destination’s IANA timezone for the calendar export. The profile timezone is used to classify dashboard trips by the traveler’s current date. Different fields serve different purposes, so the dashboard and export can use the appropriate timezone for each operation.

![Figure 2. Entity relationships in the upgraded database.](figures/database.png)

## 8. Authentication and session management

Registration validates an email address and password before inserting a user. Node’s scrypt function hashes the password with a random salt. Login checks the resulting value through a constant-time comparison. After login, the browser receives a random token in an HttpOnly, SameSite cookie. The database holds a digest of the token, its owner and expiry. A request using an expired or revoked token is treated as signed out.

Database-backed sessions suit TripPilot because logout and password changes can revoke access immediately. A stateless signed token could reduce lookups, but revoking it before its expiry would require additional state or shorter token lifetimes. The profile includes session revocation and an all-devices logout. Secure cookies are enabled when the configured site origin uses HTTPS. [Node.js](https://nodejs.org/docs/latest-v24.x/api/crypto.html) · [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)

## 9. External API integration

Open-Meteo provides city search and forecast fields. A bundled GeoNames index gives immediate city suggestions before live results arrive. Overpass supplies named OpenStreetMap attractions with coordinates and available object links. Frankfurter returns a dated exchange rate. The app preserves original expense amounts and scales values to cents or whole yen. Money entered in another currency is converted on the server to the trip currency.

Providers have limited coverage and can throttle requests. The server limits requests per user and per provider, validates response sizes and field types, and shares concurrent cache work when several reads need the same data. The itinerary gives extra weight to indoor places for wet forecast days and limits duplication across the trip. It places nearby activities together with gaps for transport. The local optimizer keeps fixed stops in place and compares straight-line distances. A configured OSRM server can provide road or path geometry when available. [Open-Meteo](https://open-meteo.com/en/docs) · [Overpass](https://wiki.openstreetmap.org/wiki/Overpass_API) · [Frankfurter](https://frankfurter.dev/v1/) · [OSRM](https://project-osrm.org/docs/v5.24.0/api/)

## 10. Responsive design, accessibility and usability

The interface uses a warm background, forest green actions and place photography. Wizard steps divide the inputs into smaller groups and display a live trip summary. On narrow screens the columns stack, and the calendar opens as a dialog with keyboard navigation. Activity ordering has visible move buttons as well as drag handles. Map markers have labels and the chart data can be read without interpreting the picture.

The account menu is rendered with the current session on the server. Focus styles, skip navigation and reduced-motion preferences help people move around the interface. Automated accessibility results are useful for finding detectable issues, but they cover only part of WCAG 2.2. The moderation plan sets out practical tasks for three to five people. It leaves space for errors, completion times and feedback. No participant results were collected for this report. [W3C](https://www.w3.org/TR/WCAG22/)

The trip editor treats a shortened date range as a decision with consequences. It lists removed dates, activities and notes and asks where to move the activities if they should be retained. This requires an additional choice, but keeps irreversible changes visible. The interface uses simpler status messages for routine changes, such as saving a note or completing a checklist item.

## 11. SEO and rendering

The public pages have descriptive titles, canonical URLs and a sitemap. Destination pages add geographic structured data, breadcrumbs and image metadata. The public homepage shell can be prerendered because the main copy and catalog are available at build time. Session-specific navigation streams separately. Search results and private trips depend on the request. This gives the traveler current data and keeps personalized content out of the public shell.

Interactive controls such as Leaflet need the browser and are loaded as client components. The map code is loaded only where needed. Private trip, profile and sharing pages have indexing restrictions. A direct owner check is still required for access since search-engine instructions do not protect private data. [Vercel](https://nextjs.org/docs/app/getting-started/caching)

## 12. Web security

Server-side authorization checks both the account and trip identifier. A valid child ID is checked against its trip before it is changed. Prisma issues parameterized operations, and the form schema rejects invalid ranges and unsupported currencies. The application uses Next.js Server Action origin validation. It also sets security headers and keeps provider credentials out of client code. Map popups use text nodes instead of interpreting place names as HTML.

Sharing tokens are generated randomly and stored as digests. The view looks up the token with its expiry and renders only the selected sections. The budget and notes are off by default. A user can revoke a token if it was copied to the wrong recipient. CSV export escapes text that a spreadsheet could interpret as a formula. The in-memory limiter is useful for a classroom deployment. A shared limiter would be needed for several server instances.

## 13. Testing and evaluation

On 14 December 2026, 20 Vitest tests and 14 Playwright tests passed on Windows with Node.js 24. ESLint, TypeScript and the production build also passed. Public and private layouts were checked from 320 to 1920 pixels. Axe found no violations in the tested views. Lighthouse scored the local homepage 100 for accessibility, best practices and SEO. Performance was 100 on desktop and ranged from 84 to 94 in the two mobile runs.

Table 1. Production verification checks.

| Check | Evidence | Scope |
| --- | --- | --- |
| Data and business rules | 20 Vitest tests | Migrations, dates, money, schedules and provider fallbacks |
| Browser workflows | 14 Playwright tests | Desktop Chromium and Pixel 7 emulation |
| Live providers | Four HTTP 200 responses with validated data | City search, weather, attractions and currency |
| Restart | Saved trip reopened and PDF downloaded | Existing demo account and SQLite file |

The test database is separate from the development database. The migration test starts with older records and checks that adding fields leaves them available. Deterministic provider fixtures are confined to the browser test database, so the suite is repeatable when a public provider is slow. Live checks run separately and report availability at the time of the request. The figures below were captured from a running production build using demonstration data.

## 14. Conclusion

TripPilot provides a single workflow from choosing a city to exporting or sharing a trip. The most useful changes are the edit review and the handling of uncertain external data. An itinerary can be changed without immediately discarding the traveler’s own work, and approximate routes and costs have clear labels. SQLite and the public providers remain practical for coursework. A production release would benefit from a multi-user database, shared request limits, monitored provider access and a round of moderated usability testing.

## 15. References

- Dnd Kit (n.d.) *Accessibility guide*. [Dnd Kit documentation](https://dndkit.com/legacy/guides/accessibility/)
- Frankfurter (n.d.) *Exchange rate API v1*. [Frankfurter documentation](https://frankfurter.dev/v1/)
- Leaflet (n.d.) *Leaflet 1.9.4 API reference*. [Leaflet documentation](https://leafletjs.com/reference-1.9.4.html)
- Microsoft (n.d.) *TypeScript documentation*. [TypeScript handbook](https://www.typescriptlang.org/docs/)
- Node.js (n.d.) *Crypto*. [Node.js 24 documentation](https://nodejs.org/docs/latest-v24.x/api/crypto.html)
- Open-Meteo (n.d.) *Weather forecast API*. [Open-Meteo documentation](https://open-meteo.com/en/docs)
- OpenStreetMap contributors (n.d.) *Overpass API*. [OpenStreetMap Wiki](https://wiki.openstreetmap.org/wiki/Overpass_API)
- OpenStreetMap Foundation (n.d.) *Tile usage policy*. [OSMF operations](https://operations.osmfoundation.org/policies/tiles/)
- OSRM (n.d.) *OSRM HTTP API*. [OSRM documentation](https://project-osrm.org/docs/v5.24.0/api/)
- OWASP (n.d.) *Session Management Cheat Sheet*. [OWASP documentation](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- PDFKit (n.d.) *Getting started*. [PDFKit documentation](https://pdfkit.org/docs/getting_started.html)
- Prisma (n.d.) *Prisma ORM documentation*. [Prisma](https://www.prisma.io/docs/orm)
- React (n.d.) *Quick Start*. [React documentation](https://react.dev/learn)
- Recharts (n.d.) *Recharts*. [Recharts documentation](https://recharts.github.io/en-US/)
- SQLite (n.d.) *Appropriate uses for SQLite*. [SQLite](https://www.sqlite.org/whentouse.html)
- Tailwind CSS (n.d.) *Styling with utility classes*. [Tailwind CSS documentation](https://tailwindcss.com/docs/styling-with-utility-classes)
- Vercel (n.d.) *Caching in the App Router*. [Next.js documentation](https://nextjs.org/docs/app/getting-started/caching)
- W3C (2024) *Web Content Accessibility Guidelines 2.2*. [W3C recommendation](https://www.w3.org/TR/WCAG22/)
- Wanderlog (n.d.) *Trip planning and itineraries*. [Wanderlog](https://wanderlog.com/)

## Appendix. Application screens

![Figure 3. TripPilot homepage.](figures/home.png)

![Figure 4. Account registration.](figures/register.png)

![Figure 5. Login form.](figures/login.png)

![Figure 6. Private dashboard using demo data.](figures/dashboard.png)

![Figure 7. Destination discovery and filters.](figures/explore.png)

![Figure 8. Trip creation wizard.](figures/wizard.png)

![Figure 9. Generated activities in a saved trip using fallback suggestions.](figures/itinerary.png)

![Figure 10. Interactive map and route information.](figures/map.png)

![Figure 11. Budget summary and expenses.](figures/budget.png)

![Figure 12. Packing checklist.](figures/checklist.png)

![Figure 13. Mobile TripPilot view.](figures/mobile.png)
