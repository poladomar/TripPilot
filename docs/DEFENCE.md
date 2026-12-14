# TripPilot defence preparation

TripPilot is a travel workspace for people who want to keep their days, places, costs and packing in one place. The project keeps private data in SQLite and reads current travel information through server-side providers. The app can still save a useful plan if a provider fails.

## Source tour

| Topic | Where to show it |
| --- | --- |
| Server navigation and session | `app/layout.tsx`, `components/site-header.tsx`, `lib/auth.ts` |
| Login, registration and profile | `components/auth-form.tsx`, `lib/actions.ts`, `app/dashboard/profile/page.tsx` |
| Durable data and migration | `prisma/schema.prisma`, `prisma/migrations/`, `lib/db.ts` |
| Destination search and forecast | `app/api/travel/route.ts`, `lib/services.ts`, `components/city-autocomplete.tsx` |
| Planning and safe editing | `components/wizard.tsx`, `components/trip-edit-review.tsx`, `lib/schedule.ts`, `lib/trip-undo.ts` |
| Map and optimization | `components/map-panel.tsx`, `components/trip-map.tsx`, `lib/routing.ts`, `lib/road-routes.ts` |
| Money and budgets | `components/budget.tsx`, `lib/money.ts`, `lib/trip-edit.ts` |
| Sharing and files | `lib/sharing.ts`, `app/share/`, `lib/export-data.ts`, `lib/export-pdf.ts` |
| Public pages and SEO | `app/destinations/`, `app/sitemap.ts`, `app/robots.ts` |
| Verification | `tests/`, `docs/TESTING.md`, `docs/REQUIREMENTS_MATRIX.md` |

## Likely questions

1. **What does TripPilot do?** It combines destination discovery, an editable daily itinerary, a map, a budget and a packing list under one account.
2. **Why build it?** Planning a trip often involves copying details among maps, spreadsheets and notes. Keeping those records together makes changes easier to review.
3. **Who is it meant for?** It suits independent travelers, students and small groups who plan their own trips.
4. **How do you start it?** Install with `npm ci`, apply migrations, seed the catalog and run `npm run dev`. The separate demo command prepares example data.
5. **What is the frontend?** It is the interface the traveler uses, including the React forms, calendar and map.
6. **What is the backend?** It is the code that validates requests, checks sessions, talks to providers and persists changes.
7. **Why Next.js?** It allows page rendering, protected routes, form actions and external API handlers in one TypeScript project.
8. **Why React?** Components let the same forms, buttons and cards be reused. Client state is useful during a multi-step plan.
9. **Why TypeScript?** It catches mismatches between an activity, its itinerary view and the expected mutation input. Runtime validation is still required.
10. **What is SSR?** The server creates the page for a request. It can read the current session and fetch the traveler’s current records.
11. **What is SSG?** The server prepares reusable HTML content ahead of requests. TripPilot uses this idea for public catalog content.
12. **What is CSR?** The browser runs client JavaScript to update interactive elements such as the Leaflet map or wizard controls.
13. **How do private and public rendering fit together?** Static public content can be prepared ahead of time. A suspense boundary lets account navigation be filled from the current request.
14. **Why SQLite instead of PostgreSQL?** SQLite fits a local, single-server coursework demo and simplifies setup. PostgreSQL would be preferable for multiple instances and many simultaneous writers.
15. **What does Prisma do?** It generates a typed interface to the database and applies named schema migrations.
16. **How are a trip and its activities related?** A trip has days and each day has activities. The unique trip and date pair stops duplicate dates.
17. **Why store dates as ISO strings?** A travel day is a calendar date. Keeping `YYYY-MM-DD` prevents a UTC conversion from changing the chosen day.
18. **How is the trip length calculated?** Both endpoints count. The planner uses UTC calendar arithmetic and validates the range against the 30-day limit.
19. **How does registration work?** The server validates the fields, hashes the password, creates a user and starts a database-backed session.
20. **How does login work?** The server finds the account by normalized email and compares the submitted password with its stored salted hash.
21. **What is the difference between a cookie and a session?** The cookie carries a random credential. The session row links its digest to a user and expiry.
22. **Why hash passwords?** The server needs a way to verify a password without recovering it. Scrypt slows down guessing against a stolen password database.
23. **Why hash session tokens?** A copy of the database should not directly contain working browser bearer tokens.
24. **How are sessions invalidated?** The server removes the session row on logout and checks expiry when it reads a token. The user can also revoke other sessions or log out everywhere.
25. **How do you keep another user’s trip private?** Every private read and mutation checks the session and matches the trip’s owner. Child IDs are checked against the same trip.
26. **What prevents invalid input or SQL injection?** Zod checks data from forms and upstream providers. Prisma builds typed queries using parameters.
27. **What is an API?** It is a defined way for software to request data or actions. For example, the weather endpoint returns forecast fields as JSON.
28. **Why call providers through the backend?** Validation, request limits, timeouts and caching are handled in one place and secrets can stay server-side.
29. **What happens when an external API fails?** The UI shows an unavailable state and the planner produces general suggestions. Failed exchange rates prevent that conversion from being saved.
30. **What are the external data sources?** Open-Meteo provides weather and geocoding, Overpass returns named OpenStreetMap places, and Frankfurter supplies exchange rates.
31. **How does the itinerary algorithm choose places?** It scores places by interest, distance and weather, then selects points near one another to fit available time slots.
32. **How does the planner avoid inventing information?** It labels OpenStreetMap entries by source and keeps suggested durations and travel estimates separate from confirmed venue information.
33. **What happens when I change destination?** The edit review asks whether to replace the old activities or keep them with their original destination shown.
34. **How does route optimization work?** It chooses nearby stops first, then tries reversing segments to find shorter routes. Locks and fixed times separate the movable segments.
35. **What is an approximate route?** Its distances are straight-line distances between coordinates. The estimated time uses an assumed speed for the selected mode.
36. **Why Leaflet?** It supports clustered visual information, labeled markers and map interactions without a proprietary map SDK. The tile provider still has an attribution policy.
37. **How do budget calculations avoid rounding errors?** Monetary values are stored in cents or whole yen. Conversion multiplies integer amounts by a decimal rate and rounds once into the target unit.
38. **Why separate planned and actual spending?** Adding both would count the estimate and payment for the same cost as two real expenses.
39. **Why Recharts?** It integrates with React, resizes automatically and supports the comparisons needed here. Text tables keep the values accessible.
40. **Can someone edit a shared trip?** Link holders can view the selected sections until the token expires or the owner revokes it. Editing requires ownership.
41. **What makes the sharing link difficult to guess?** It contains 32 random bytes. The database keeps its digest and expiration.
42. **What is included in an export?** The user selects an itinerary, budget, checklist or complete PDF and can opt into private notes. CSV and calendar files serve other uses.
43. **How is the site responsive?** CSS grids change columns as the available width changes. Forms and the calendar retain their labels and keyboard controls on narrow screens.
44. **How did you test accessibility?** Automated scans cover rendered pages, and browser tests exercise keyboard controls and narrow layouts. A separate plan describes a moderated usability study.
45. **How does SEO work?** Public destinations have titles, descriptions, canonical URLs and structured data. The sitemap contains public routes, and private views send indexing restrictions.
46. **How did you verify migrations?** An isolated SQLite test inserts legacy records, applies the new migration and checks that existing activities, sessions and relations are preserved.
47. **What would you improve for deployment?** I would use PostgreSQL and a shared rate limiter, set up backups and monitoring, and select managed provider capacity appropriate to expected traffic.
48. **What are the limits of the demo?** Public service availability can vary, reference rates differ from bank charges and route estimates depend on the configured routing service.

## Live demonstration, approximately eight minutes

| Time | Open and demonstrate | What to explain |
| --- | --- | --- |
| 0:00–0:45 | Open the homepage, switch the theme and enter Barcelona in search | Explain the problem and show how the public catalog is discoverable |
| 0:45–1:30 | Open Barcelona, show map and currency, then log in with the demo account | Explain provider attribution and the session-aware header |
| 1:30–2:15 | Open the dashboard and the example trip | Point out the status, packing progress and currency grouping |
| 2:15–3:35 | Add an activity to Day 1, set its time and lock it. Regenerate the day and undo | Explain the difference between manual and generated activities and why transactions matter |
| 3:35–4:25 | Filter the map to Day 1 and open the route summary | Explain straight-line calculations and how a configured router changes the result |
| 4:25–5:20 | Add a dated expense and show planned and actual values | Explain minor units and the remaining budget calculation |
| 5:20–6:15 | Download the itinerary PDF, then create and revoke a read-only link | Explain privacy options and why the sharing token is stored as a digest |
| 6:15–7:05 | Open the trip in a narrow browser viewport and use Tab to navigate | Show responsive controls and keyboard access |
| 7:05–8:00 | Open the schema and test report | Explain the migration, show test evidence and acknowledge provider and deployment limits |
