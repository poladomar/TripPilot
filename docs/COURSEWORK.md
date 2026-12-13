# TripPilot coursework report

## Introduction

TripPilot is a Smart Travel Planner that combines destination discovery, itinerary design, expense tracking and trip preparation in a browser. The coursework implementation demonstrates a full-stack application with user accounts, live data integrations and persistent trip records.

## Domain analysis

A trip changes throughout planning. Travelers may discover destinations first, narrow by preferences, estimate a budget, or revisit an existing itinerary after booking. Weather and attraction results have different levels of certainty from user-entered records. TripPilot keeps the workspace available when a provider fails and labels forecasts, map listings and personal estimates according to their sources.

## Functional requirements

Users can create accounts, sign in, adjust profile settings and maintain private trips. A three-step wizard records a destination, departure location, dates, party size, budget and preferences. The trip view groups day-by-day activities, maps, spending and checklist progress. Users can change activity order or day, update notes, track planned and actual spending, and save places.

## Non-functional requirements

The interface adapts between desktop and mobile, supports keyboard input and reduced motion, and renders public pages with descriptive metadata. The core works locally without paid keys. Server-side validation and ownership checks protect private records.

## System architecture and technology selection

Next.js App Router provides server rendering, route handlers, metadata and Server Actions in one codebase. React supports interactive sections such as the wizard, filters and chart tooltips. TypeScript represents form and data boundaries. Tailwind CSS and shared design tokens keep typography, spacing and themes consistent. Prisma maps relational entities to SQLite, which is straightforward to run with a single local application. Leaflet and Recharts provide interactive map and expense views.

## Session management

After password verification, the server creates an opaque random token and stores its digest with an expiry and user relationship. A protected request looks up that digest and validates its expiry. Logout clears the cookie and removes the session. Password changes revoke existing sessions. Tests use two independent browser contexts to exercise private trip access.

## External API integration

A backend route validates coordinates, city queries and supported currencies before requesting data from Open-Meteo, Overpass and Frankfurter. Provider-specific cache periods reduce outbound load. Network failures produce a provider-unavailable message while the planning data stays usable. Map tiles are the browser’s direct provider requests and include OpenStreetMap attribution.

## Database implementation

The Prisma schema separates users, preferences, sessions, destinations, trips, itinerary days, activities, expenses, checklist items, saved places and cached responses. Composite keys enforce unique favorites and trip dates. Cascading relationships remove dependent records on deletion. The migration and seed script create the schema and curated demonstration catalog. Money is stored in integer minor units.

## Responsive design, UI and accessibility

The trip page places itinerary and map side by side on wide screens and stacks them on narrow screens. Semantic headings, labels, a skip link, focus styles, state feedback and expandable chart data support navigation. The wizard groups related inputs into three steps. The app uses restrained color and motion and supports both light and dark themes.

## SEO and rendering

The public landing page and sitemap are generated statically. Destination detail pages use slug-specific titles, descriptions, canonical URLs, Open Graph metadata and TouristDestination structured data. The explorer renders its filter or search results on the server, and private views render per request with noindex metadata. Next Image creates responsive optimized versions of curated destination photography.

## Security

The app hashes salted passwords with scrypt, stores session digests, and checks session identity and record ownership before private database access. Server Actions validate origins and payloads, and database queries use Prisma parameters. Per-process request limits and timeouts bound common abuse and provider failure. HTTPS enables secure cookies through the public origin configuration.

## Testing

The unit suite covers dates, itinerary generation, budget arithmetic, provider validation and cache behavior. Playwright exercises registration, login and logout, private routes, trip and expense changes, mobile layouts and automated accessibility checks against the production server. The testing notes record executed results and the limits of automated assessment.

## Conclusion

TripPilot demonstrates persistent travel planning across the public explorer and private trip workspace. The rule-based planner keeps the main workflow available independently of paid services. Data quality and coverage vary across public providers. The design prioritizes a locally reproducible coursework demonstration.