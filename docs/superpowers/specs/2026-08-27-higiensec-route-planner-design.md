# Higiensec Route Planner — Design

**Date:** 2026-08-27
**Status:** Approved for planning

## Purpose

A demo web app for a Monterrey dry-cleaning business (Higiensec) that optimizes
the daily route for a single delivery/pickup van. An operator submits customer
addresses one at a time; the app re-optimizes the visiting order the moment each
address is added and shows the result on a real street map. Intended to be shown
to a shareholder and deployed publicly on Vercel.

All external services used are free and keyless.

## Scope

### In scope

- One van. Depot (the Higiensec shop) is a fixed start and end point.
- Add an address (free text) → geocode → add as a stop.
- Automatic route re-optimization on every add/remove.
- Fixed service time of 5 minutes per stop.
- Real street map with numbered markers and a road-following route line.
- Itinerary list with per-stop ETA and totals (distance, time).
- 10 pre-seeded fake addresses in San Pedro Garza García + the depot.
- "Reset demo" to restore the seeded state.
- Deployable to Vercel with zero configuration.

### Out of scope (YAGNI)

- Multiple vans / fleet.
- Van capacity limits.
- Customer time windows.
- Distinguishing pickups from deliveries.
- Live traffic.
- Database / persistence / user accounts.
- Importing real customer data.
- Drag-to-reorder the itinerary.

## Architecture

Single-page Next.js app (App Router), TypeScript. Logic runs client-side except
for one geocoding proxy route. Deployed on Vercel.

### Server

- `GET /api/geocode?q=<address>`
  - Proxies OpenStreetMap Nominatim search.
  - Sets a descriptive `User-Agent` (required by Nominatim usage policy).
  - In-memory cache (Map keyed by normalized query) to avoid repeat calls.
  - Returns `200 { lat: number, lon: number, label: string }` on a hit,
    `404 { error: "not_found" }` when Nominatim returns no result,
    `502 { error: "upstream" }` on upstream failure.

### Client library modules (pure where possible, unit-tested)

- `lib/types.ts`
  - `Stop { id: string; label: string; lat: number; lon: number; kind: "depot" | "stop" }`
  - `RoutePlan { orderedStops: Stop[]; totalKm: number; totalMin: number;
    etas: string[]; geometry: GeoJSON.LineString; approximate: boolean }`

- `lib/seedData.ts`
  - Exports `DEPOT: Stop` and `SEED_STOPS: Stop[]` (10 entries).
  - Every entry has hard-coded `lat`/`lon` (pre-geocoded during implementation)
    so the demo never depends on a live lookup for its initial state.
  - Addresses are plausible San Pedro Garza García streets/colonias.

- `lib/distanceMatrix.ts`
  - `getDurationMatrix(points: LatLon[]): Promise<{ seconds: number[][];
    approximate: boolean }>`
  - Primary: OSRM public `/table/v1/driving` service.
  - Fallback (on non-200, network error, or >5 s): haversine distance between
    every pair divided by an assumed 30 km/h average speed; sets
    `approximate: true`.

- `lib/optimize.ts`
  - `optimizeOrder(matrix: number[][], depotIndex = 0): number[]`
  - Returns an index order that starts and ends at `depotIndex`, minimizing
    total matrix cost.
  - `n <= 10` non-depot stops: exact Held–Karp dynamic programming.
  - `n > 10`: nearest-neighbour construction + 2-opt improvement.
  - Edge cases: 0 stops → `[0, 0]` conceptually (just the depot); 1 stop →
    `[0, 1, 0]`.

- `lib/routeGeometry.ts`
  - `getRouteGeometry(orderedPoints: LatLon[]): Promise<{ geometry:
    GeoJSON.LineString; approximate: boolean }>`
  - Primary: OSRM public `/route/v1/driving` with `geometries=geojson`,
    `overview=full`.
  - Fallback (same triggers as the matrix): a `LineString` of the straight
    segments between ordered points; sets `approximate: true`.

- `lib/planRoute.ts`
  - `planRoute(stops: Stop[]): Promise<RoutePlan>`
  - Orchestration: build `[depot, ...stops]` point list → `getDurationMatrix`
    → `optimizeOrder` → reorder stops → `getRouteGeometry` for the ordered
    points → compute totals and ETAs via `lib/format.ts`.
  - `approximate` in the result is `true` if either the matrix or the geometry
    fell back.

- `lib/format.ts`
  - `formatKm(meters)`, `formatDuration(minutes)`.
  - `computeEtas(orderedLegSeconds: number[], startClock = "09:00",
    serviceMinutes = 5): string[]` — cumulative drive time plus 5 minutes of
    service at each stop, formatted as local clock times.

## Data flow — the "instant re-optimize" loop

1. On mount: state initialized to `[DEPOT, ...SEED_STOPS]`; `planRoute` runs;
   itinerary, map, and totals render.
2. Operator submits an address → `GET /api/geocode` → on success a new `Stop`
   is appended to state; on failure an inline error shows and nothing is added.
3. Any change to the stops array triggers `planRoute`, debounced ~300 ms. An
   "optimizing…" indicator overlays the itinerary while it runs.
4. `planRoute` result replaces: the ordered itinerary rows, the map markers
   (renumbered), the route polyline, and the summary card.
5. Each non-depot itinerary row has a remove control → removes the stop from
   state → same pipeline re-runs.
6. "Reset demo" restores state to `[DEPOT, ...SEED_STOPS]`.
7. All state is in-memory React state. A full page reload returns to the seed.

### Guarding against races

Re-optimization is async and can be triggered again before the previous run
finishes. `planRoute` calls are tagged with an incrementing request id; only the
result from the latest id is applied to state.

## UI (Layout A — dispatcher console)

- **Header:** "Higiensec · Route Planner" title, "Reset demo" button.
- **Left column (~40% width):**
  - Address text input + "Add & optimize" button (also submits on Enter).
  - Inline error line ("Couldn't find that address — try adding the colonia.").
  - "Approximate distances" badge when the current plan used a fallback.
  - Optimized itinerary list:
    - Row 0: depot, labeled "Shop (start)".
    - Rows 1..n: number, address label, ETA, remove control.
    - Final row: depot, labeled "Shop (return)".
  - Summary card: total distance, total time (incl. service), stop count.
  - "Optimizing…" overlay while `planRoute` is in flight.
- **Right column (~60% width):**
  - MapLibre GL map, OpenFreeMap style URL.
  - Numbered markers matching the itinerary.
  - Route polyline from the plan geometry.
  - Auto fit-to-bounds when the plan changes.
- Responsive: below ~900 px the columns stack (map first, then itinerary).

## Error handling

| Condition | Behavior |
|---|---|
| Geocode returns 404 | Inline message; stop not added. |
| Geocode returns 502 / network error | Inline message "Address lookup is unavailable right now."; stop not added. |
| OSRM `/table` slow (>5 s) or errors | Haversine matrix fallback; plan marked approximate. |
| OSRM `/route` slow (>5 s) or errors | Straight-line geometry fallback; plan marked approximate. |
| Duplicate address (same normalized label already a stop) | Ignored; brief toast "That address is already on the route." |
| Address geocodes far outside the Monterrey area | Still added and plotted; soft warning chip on the row. |

## Testing

Vitest unit tests:

- `optimize.ts`: known small matrices resolve to the known optimal order; depot
  stays at both ends; handles 0 and 1 stop; nearest-neighbour + 2-opt path
  produces a valid permutation for n > 10.
- `format.ts`: `computeEtas` accumulates drive time plus 5 min service per stop;
  formatting helpers.
- `distanceMatrix.ts`: haversine fallback distances are correct for known
  coordinate pairs; fallback sets `approximate: true`.
- `seedData.ts`: 11 total points; every point has finite `lat`/`lon`; exactly
  one `kind: "depot"`.
- `planRoute.ts`: one smoke test with `fetch` mocked — returns a well-formed
  `RoutePlan`; `approximate` is `true` when a dependency falls back.

No end-to-end tests for this demo.

## Deployment

- Repo pushed to GitHub.
- Imported into Vercel as a Next.js project — no build config, no environment
  variables (every upstream is keyless).
- `README.md` documents:
  - `npm install`, `npm run dev` for local use.
  - `npm test` for the unit suite.
  - The Vercel import steps.
  - The free upstreams used and their fair-use nature (OpenFreeMap, Nominatim,
    OSRM public demo server) — noting the app degrades to approximate distances
    if the OSRM demo server is unavailable.

## External services (all free, no key)

| Service | Use | Notes |
|---|---|---|
| OpenFreeMap | Vector map tiles / style | No key, no rate limit stated; community funded. |
| OSM Nominatim | Geocoding | 1 req/s policy; proxied with a real User-Agent; cached. |
| OSRM public demo server | Drive-time matrix + route geometry | Demo server, best-effort; app has a haversine/straight-line fallback. |
| Vercel | Hosting | Free hobby tier. |
