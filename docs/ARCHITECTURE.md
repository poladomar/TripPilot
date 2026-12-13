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
  Browser -->|Attributed tiles| Maps[OpenStreetMap tile server]
```

The landing page and metadata routes can be statically generated because they use the curated catalog. The explorer reads query parameters on the server to render filtered results and optional live search. Destination detail pages render on the server to display the signed-in user’s favorite status. Protected routes use request-time rendering to validate the session and query current records. Client components handle transient UI such as the wizard steps, chart tooltips, map and forecast.

Server Actions parse form inputs, check ownership and apply persistent mutations. Rule-based itinerary and budget calculations live in a framework-independent module. Leaflet loads on the client because it needs DOM and viewport information. Recharts has an expandable data list for keyboard and assistive-technology access.