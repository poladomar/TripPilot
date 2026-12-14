# Travel providers

The same-origin endpoint `GET /api/travel` returns JSON. It validates parameters and returns HTTP 400 for invalid input, 429 for excessive requests and 503 when provider data cannot be retrieved.

| Query | Backend service | Cache |
| --- | --- | --- |
| `type=search&q=Lisbon` | Open-Meteo Geocoding | One day |
| `type=weather&latitude=38.722&longitude=-9.139` | Open-Meteo Forecast | 30 minutes |
| `type=attractions&latitude=38.722&longitude=-9.139` | OpenStreetMap Overpass | One day |
| `type=exchange&from=EUR&to=USD` | Frankfurter reference rates | Six hours |

City autocomplete starts with a bundled GeoNames index and requests live suggestions once a city name reaches three characters. The trip planner uses it for both destination and departure. Travelers can also type a departure such as an airport or station. TripPilot validates that live results describe populated places, matches city-name prefixes without case or accent differences, and deduplicates results by GeoNames ID. Submitting a country name in the explorer searches the indexed cities in that country.

The local index is adapted from the GeoNames `cities15000.zip` and `admin1CodesASCII.txt` exports retrieved on 7 December 2026. TripPilot retained the 500 largest entries, up to three large entries per country or territory, and capital entries after filtering to populated places. The 957 unique rows contain the GeoNames ID, city name, country code, coordinates, and first-level administrative area. [GeoNames downloads](https://download.geonames.org/export/dump/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Provider requests use fixed upstream hosts and time out after seven seconds, with a 12-second timeout per Overpass request. The process caps calls per provider, coalesces concurrent cache misses, limits JSON response size and clears expired entries periodically. TripPilot uses the VK Maps public Overpass instance first and retries once through Private.coffee on errors or invalid responses. Attraction requests send rounded destination coordinates. Queries look up up to 48 named objects within at most 3.5 km and use a five-second server-side query timeout. The planner uses an independent deadline so it can fall back while cache work completes. Weather uses the destination’s local date and displays only entries returned within the 16-day forecast window. Frankfurter returns a reference date for non-identity rates.

Map tiles load directly in the browser so the browser can honor provider caching headers and supply a referrer. The map displays the required attribution and makes requests for visible tiles as users navigate. Attraction listings use OpenStreetMap labels. User-entered expenses and itinerary suggestions have separate labels in the UI.

## Owner endpoints

| Endpoint | Purpose |
| --- | --- |
| `GET /api/trips/[id]/conversion` | Reference preview for confirmed changes to trip currency |
| `GET /api/trips/[id]/route` | Geometry through an explicitly configured OSRM profile, with straight-line estimates in the map when it is unavailable |
| `GET /trips/[id]/export?format=pdf&section=itinerary` | File download with owner checks and optional section selection |

OSRM URLs are server-only. Configure separate instances for the walking, cycling or driving profiles you use. Public demonstration routing servers are outside the default setup. TripPilot shows direct distances and approximate time estimates when routing is unavailable. Tile usage, Open-Meteo’s free non-commercial terms and public Overpass limits should be reviewed again before commercial deployment.

- [Open-Meteo forecast docs](https://open-meteo.com/en/docs) and [free service terms](https://open-meteo.com/en/terms)
- [Open-Meteo geocoding docs](https://open-meteo.com/en/docs/geocoding-api)
- [OpenStreetMap public Overpass instances](https://wiki.openstreetmap.org/wiki/Overpass_API#Public_Overpass_API_instances), [Private.coffee Overpass terms](https://overpass.private.coffee/) and [tile policy](https://operations.osmfoundation.org/policies/tiles/)
- [Frankfurter v1 docs](https://frankfurter.dev/v1/)
- [OSRM HTTP API](https://project-osrm.org/docs/v5.24.0/api/)
- [Unsplash license](https://unsplash.com/license) and [destination photo credits](../lib/destination-credits.json)

## Activity photography

The planner preview and saved itineraries use locally bundled, illustrative photos for common activity suggestions. The original photos are available under the [Unsplash license](https://unsplash.com/license).

- [Museum gallery by Felix Ngo](https://unsplash.com/photos/people-browsing-art-in-a-gallery-ZWK9sr8d860)
- [City street by Mert Ceyhan](https://unsplash.com/photos/a-cobblestone-street-in-a-european-city-6KDj1ItvqlM)
- [Outdoor market by Melanie Weidmann](https://unsplash.com/photos/outdoor-market-stall-with-fresh-produce-and-baskets-C82ycpckTYA)
- [Park path by MAK](https://unsplash.com/photos/sunlight-through-trees-on-park-path-qUjxAZyi8RQ)
- [Coastal path by Fabio Sasso](https://unsplash.com/photos/coastal-path-overlooking-a-sandy-beach-and-ocean-1Hizs9H-0OE)
- [Dinner table by Neon Wang](https://unsplash.com/photos/overhead-view-of-a-table-set-with-gourmet-dishes-rlClfxPYxQM)
- [Evening walk by Surinder Singh](https://unsplash.com/photos/old-city-street-illuminated-at-night-with-warm-building-lights-r6jCjsK7qm4)
