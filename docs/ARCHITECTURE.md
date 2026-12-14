# Architecture

```mermaid
flowchart LR
  Browser -->|Pages and forms| Next[Next.js App Router]
  Next -->|Validated Server Actions| Logic[Auth and trip rules]
  Browser -->|Same-origin travel reads| API[Travel route handler]
  Next --> Logic
  API --> Providers[Fixed travel provider clients]
  Logic --> Prisma
  Providers --> Prisma
  Prisma --> SQLite[(SQLite)]
  Providers --> Weather[Open-Meteo]
  Providers --> OSM[Overpass]
  Providers --> FX[Frankfurter]
  API -. Optional road geometry .-> OSRM[Profile-specific OSRM]
  Next --> PDF[PDF, CSV, calendar and print]
  Browser -->|Attributed tiles| Maps[OpenStreetMap tile server]
```

The production build uses Cache Components and partial prerendering. The homepage, curated destination pages and public layout serve prerendered content. A Suspense boundary streams the account navigation for the current request. The explorer reads filters and searches on the server. Destination pages resolve favorite status per user. Private pages resolve membership and records at request time. The sitemap and robots routes are static because they use public configuration and the curated catalog.

Server Actions validate forms and use authenticated owner checks. `lib/trip-plan.ts` collects cached source data before generation. `lib/schedule.ts` builds the plan, and `lib/routing.ts` ranks route proposals while keeping anchors. `lib/trip-edit.ts` checks the currency and removed-date decisions before applying changes in a transaction. The undo snapshot is checked against the trip revision to protect later edits.

Interactive controls run on the client. Leaflet and Recharts are loaded dynamically, and chart figures have text equivalents. Map tiles come from the attributed tile provider. Queries for weather, places, exchange rates and optional route geometry are handled on the server. Owners download files through an authenticated route. Share views resolve a separate link digest and select only the permitted sections of the document.
