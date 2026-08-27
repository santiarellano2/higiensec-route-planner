# Higiensec Route Planner

A one-van route-optimization demo for a Monterrey dry cleaner. Enter a San Pedro
Garza García address and the app re-optimizes the delivery / pickup order
immediately, drawing it on a real street map.

## Assumptions (demo scope)

- One van. It starts and ends at the shop (the depot).
- 5 minutes of service time per stop.
- No time windows, no capacity limit, no pickup/delivery distinction, no traffic.
- State lives in the browser only. "Reset demo" restores the 10 seeded addresses.

## Running locally

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # unit tests (Vitest)
```

## How it works

1. `/api/geocode` proxies OpenStreetMap Nominatim to turn a typed address into
   coordinates (cached in memory).
2. `lib/planRoute.ts` builds a drive-time matrix from the OSRM public server,
   solves the visiting order (exact for ≤ 10 stops, nearest-neighbour + 2-opt
   above that), then fetches a road-following polyline from OSRM.
3. If OSRM is slow or unavailable, the app falls back to straight-line distances
   and shows an "Approximate distances" badge — the demo keeps working.

All third-party services are free and require no API key: OpenFreeMap (map
tiles), Nominatim (geocoding), OSRM public demo server (routing).

## Project layout

| Path | Responsibility |
|---|---|
| `app/page.tsx` | Mounts `<RoutePlanner />` |
| `app/api/geocode/route.ts` | Nominatim proxy with in-memory cache |
| `lib/optimize.ts` | TSP solver (Held–Karp / nearest-neighbour + 2-opt) |
| `lib/distanceMatrix.ts` | OSRM `/table` matrix + haversine fallback |
| `lib/routeGeometry.ts` | OSRM `/route` polyline + straight-line fallback |
| `lib/planRoute.ts` | Orchestrates matrix → optimize → geometry → totals/ETAs |
| `lib/seedData.ts` | Depot + 10 pre-geocoded San Pedro stops |
| `components/RoutePlanner.tsx` | State, debounced re-optimization, race guard |
| `components/MapView.tsx` | MapLibre map, markers, route line, fit-bounds |

## Deploying to Vercel

1. Push this repo to GitHub.
2. In Vercel: **Add New… → Project**, import the repo.
3. Framework preset: **Next.js**. No environment variables are needed.
4. Deploy.

Note: the OSRM public demo server is best-effort. For a heavier or more reliable
deployment, sign up for a free OpenRouteService key and swap the `OSRM_BASE`
calls in `lib/distanceMatrix.ts` and `lib/routeGeometry.ts`.
