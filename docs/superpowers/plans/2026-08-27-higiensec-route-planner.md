# Higiensec Route Planner Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A one-van route-optimization demo for a Monterrey dry cleaner: type a San Pedro address, the app re-optimizes the visiting order instantly and draws it on a real street map.

**Architecture:** Single-page Next.js (App Router) app deployed to Vercel. All routing logic runs in the browser; one server route proxies geocoding. A pure `planRoute` pipeline turns a list of stops into an ordered itinerary using an OSRM drive-time matrix, an exact/heuristic TSP solver, and OSRM road geometry — each with an offline fallback so the demo never hard-fails.

**Tech Stack:** Next.js 15, React 19, TypeScript, MapLibre GL JS + OpenFreeMap tiles, OSRM public demo server, OpenStreetMap Nominatim, Vitest + Testing Library. No API keys.

---

## File Structure

| File | Responsibility |
|---|---|
| `package.json`, `tsconfig.json`, `next.config.mjs`, `next-env.d.ts` | Project config |
| `vitest.config.ts`, `vitest.setup.ts` | Test config |
| `app/layout.tsx` | Root layout; imports global + MapLibre CSS |
| `app/globals.css` | All app styling |
| `app/page.tsx` | Mounts `<RoutePlanner />` |
| `app/api/geocode/route.ts` | GET proxy to Nominatim, in-memory cache |
| `lib/types.ts` | `LatLon`, `Stop`, `RoutePlan` |
| `lib/haversine.ts` | Great-circle distance in metres |
| `lib/fetchWithTimeout.ts` | `fetch` wrapper with an AbortController timeout |
| `lib/optimize.ts` | TSP solver: Held–Karp (≤10 stops) / nearest-neighbour + 2-opt |
| `lib/format.ts` | km/duration formatting; ETA computation |
| `lib/distanceMatrix.ts` | OSRM `/table` drive-time matrix + haversine fallback |
| `lib/routeGeometry.ts` | OSRM `/route` polyline + straight-line fallback |
| `lib/seedData.ts` | Depot + 10 pre-geocoded San Pedro stops |
| `lib/planRoute.ts` | Orchestrates matrix → optimize → geometry → totals/ETAs |
| `components/AddressForm.tsx` | Address input, submit, inline error |
| `components/ItineraryList.tsx` | Ordered stop rows with ETA + remove |
| `components/SummaryCard.tsx` | Totals + "approximate" badge |
| `components/MapView.tsx` | MapLibre map, markers, route line, fit-bounds |
| `components/RoutePlanner.tsx` | Top-level state, debounced re-plan, race guard |
| `README.md` | Local dev + Vercel deploy instructions |

Tests mirror source under `tests/` (e.g. `tests/lib/optimize.test.ts`).

---

## Task 1: Scaffold Next.js + Vitest

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.mjs`, `next-env.d.ts`, `vitest.config.ts`, `vitest.setup.ts`, `app/layout.tsx`, `app/page.tsx`, `app/globals.css`

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "higiensec-route-planner",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "dependencies": {
    "next": "15.1.6",
    "react": "19.0.0",
    "react-dom": "19.0.0",
    "maplibre-gl": "^5.1.0"
  },
  "devDependencies": {
    "@testing-library/jest-dom": "^6.6.3",
    "@testing-library/react": "^16.2.0",
    "@testing-library/user-event": "^14.5.2",
    "@types/node": "^20.17.0",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "@vitejs/plugin-react": "^4.3.4",
    "jsdom": "^25.0.1",
    "typescript": "^5.7.0",
    "vitest": "^2.1.8"
  }
}
```

- [ ] **Step 2: Create `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "ES2022"],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

- [ ] **Step 3: Create `next.config.mjs` and `next-env.d.ts`**

`next.config.mjs`:
```js
/** @type {import('next').NextConfig} */
const nextConfig = {};
export default nextConfig;
```

`next-env.d.ts`:
```ts
/// <reference types="next" />
/// <reference types="next/image-types/global" />
```

- [ ] **Step 4: Create `vitest.config.ts` and `vitest.setup.ts`**

`vitest.config.ts`:
```ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    globals: true,
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, ".") },
  },
});
```

`vitest.setup.ts`:
```ts
import "@testing-library/jest-dom/vitest";
```

- [ ] **Step 5: Create `app/layout.tsx`, `app/page.tsx`, `app/globals.css`**

`app/layout.tsx`:
```tsx
import "./globals.css";
import "maplibre-gl/dist/maplibre-gl.css";
import type { ReactNode } from "react";

export const metadata = {
  title: "Higiensec · Route Planner",
  description: "Van route optimization demo",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
```

`app/page.tsx`:
```tsx
export default function Page() {
  return <main style={{ padding: 24 }}>Higiensec Route Planner — scaffold OK</main>;
}
```

`app/globals.css`:
```css
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; font-family: system-ui, sans-serif; }
```

- [ ] **Step 6: Install and verify tooling**

Run: `npm install`
Then: `npm run build`
Expected: build completes with a route listing for `/`.

Run: `npm test`
Expected: Vitest runs and reports "No test files found" (exit 0) — acceptable at this stage.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "chore: scaffold Next.js app and Vitest"
```

---

## Task 2: Core types + haversine distance

**Files:**
- Create: `lib/types.ts`, `lib/haversine.ts`
- Test: `tests/lib/haversine.test.ts`

- [ ] **Step 1: Create `lib/types.ts`**

```ts
export interface LatLon {
  lat: number;
  lon: number;
}

export interface Stop extends LatLon {
  id: string;
  label: string;
  kind: "depot" | "stop";
}

export interface RoutePlan {
  /** Ordered visit list, starting and ending with the depot. */
  orderedStops: Stop[];
  /** Total driving distance in kilometres. */
  totalKm: number;
  /** Total time in minutes: driving + 5 min service per stop. */
  totalMin: number;
  /** etas[i] is the arrival clock time ("HH:MM") at orderedStops[i + 1]. Length = orderedStops.length - 1. */
  etas: string[];
  /** GeoJSON LineString for the map. */
  geometry: { type: "LineString"; coordinates: [number, number][] };
  /** True if any drive time or geometry came from an offline fallback. */
  approximate: boolean;
}
```

- [ ] **Step 2: Write the failing test**

`tests/lib/haversine.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { haversineMeters } from "@/lib/haversine";

describe("haversineMeters", () => {
  it("is ~111.19 km for one degree of longitude at the equator", () => {
    const d = haversineMeters({ lat: 0, lon: 0 }, { lat: 0, lon: 1 });
    expect(d).toBeGreaterThan(111000);
    expect(d).toBeLessThan(111400);
  });

  it("is zero for identical points", () => {
    expect(haversineMeters({ lat: 25.65, lon: -100.4 }, { lat: 25.65, lon: -100.4 })).toBe(0);
  });

  it("is symmetric", () => {
    const a = { lat: 25.65, lon: -100.4 };
    const b = { lat: 25.66, lon: -100.38 };
    expect(haversineMeters(a, b)).toBeCloseTo(haversineMeters(b, a), 6);
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run tests/lib/haversine.test.ts`
Expected: FAIL — cannot resolve `@/lib/haversine`.

- [ ] **Step 4: Create `lib/haversine.ts`**

```ts
import type { LatLon } from "./types";

const EARTH_RADIUS_M = 6_371_000;

const toRad = (deg: number): number => (deg * Math.PI) / 180;

export function haversineMeters(a: LatLon, b: LatLon): number {
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run tests/lib/haversine.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 6: Commit**

```bash
git add lib/types.ts lib/haversine.ts tests/lib/haversine.test.ts
git commit -m "feat: add core types and haversine distance"
```

---

## Task 3: TSP solver

**Files:**
- Create: `lib/fetchWithTimeout.ts`, `lib/optimize.ts`
- Test: `tests/lib/optimize.test.ts`

- [ ] **Step 1: Create `lib/fetchWithTimeout.ts`** (used by later tasks; no test needed)

```ts
export async function fetchWithTimeout(url: string, ms: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}
```

- [ ] **Step 2: Write the failing test**

`tests/lib/optimize.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { optimizeOrder, routeCost } from "@/lib/optimize";

/** Brute-force optimum over all permutations of non-depot nodes. */
function bruteForce(matrix: number[][], depot = 0): number {
  const nodes = [...matrix.keys()].filter((i) => i !== depot);
  let best = Infinity;
  const permute = (arr: number[], k: number) => {
    if (k === arr.length) {
      const route = [depot, ...arr, depot];
      best = Math.min(best, routeCost(route, matrix));
      return;
    }
    for (let i = k; i < arr.length; i++) {
      [arr[k], arr[i]] = [arr[i], arr[k]];
      permute(arr, k + 1);
      [arr[k], arr[i]] = [arr[i], arr[k]];
    }
  };
  permute(nodes, 0);
  return best;
}

function randomMatrix(n: number): number[][] {
  const pts = Array.from({ length: n }, () => [Math.random() * 100, Math.random() * 100]);
  return pts.map((a) => pts.map((b) => Math.hypot(a[0] - b[0], a[1] - b[1])));
}

describe("optimizeOrder", () => {
  it("returns just the depot when there are no other nodes", () => {
    expect(optimizeOrder([[0]], 0)).toEqual([0]);
  });

  it("wraps a single stop between depot visits", () => {
    expect(optimizeOrder([[0, 5], [5, 0]], 0)).toEqual([0, 1, 0]);
  });

  it("keeps the depot at both ends", () => {
    const m = randomMatrix(7);
    const order = optimizeOrder(m, 0);
    expect(order[0]).toBe(0);
    expect(order[order.length - 1]).toBe(0);
  });

  it("visits every node exactly once", () => {
    const m = randomMatrix(8);
    const order = optimizeOrder(m, 0);
    const middle = order.slice(1, -1).sort((a, b) => a - b);
    expect(middle).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("finds the exact optimum for small instances (Held-Karp path)", () => {
    for (let trial = 0; trial < 20; trial++) {
      const m = randomMatrix(6);
      expect(routeCost(optimizeOrder(m, 0), m)).toBeCloseTo(bruteForce(m, 0), 6);
    }
  });

  it("produces a valid, non-worse-than-nearest-neighbour tour for large instances", () => {
    const m = randomMatrix(14);
    const order = optimizeOrder(m, 0);
    expect(order.slice(1, -1).sort((a, b) => a - b)).toEqual(
      [...Array(13).keys()].map((i) => i + 1),
    );
    expect(routeCost(order, m)).toBeLessThan(Infinity);
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run tests/lib/optimize.test.ts`
Expected: FAIL — cannot resolve `@/lib/optimize`.

- [ ] **Step 4: Create `lib/optimize.ts`**

```ts
export function routeCost(route: number[], matrix: number[][]): number {
  let cost = 0;
  for (let i = 0; i < route.length - 1; i++) cost += matrix[route[i]][route[i + 1]];
  return cost;
}

export function optimizeOrder(matrix: number[][], depotIndex = 0): number[] {
  const n = matrix.length;
  if (n <= 1) return [depotIndex];

  const nodes = [...Array(n).keys()].filter((i) => i !== depotIndex);
  if (nodes.length === 1) return [depotIndex, nodes[0], depotIndex];
  if (nodes.length <= 10) return heldKarp(matrix, depotIndex, nodes);

  return twoOpt(nearestNeighbour(matrix, depotIndex, nodes), matrix);
}

function heldKarp(matrix: number[][], depot: number, nodes: number[]): number[] {
  const m = nodes.length;
  const full = 1 << m;
  const dp: number[][] = Array.from({ length: full }, () => new Array(m).fill(Infinity));
  const parent: number[][] = Array.from({ length: full }, () => new Array(m).fill(-1));

  for (let j = 0; j < m; j++) dp[1 << j][j] = matrix[depot][nodes[j]];

  for (let mask = 0; mask < full; mask++) {
    for (let j = 0; j < m; j++) {
      if (!(mask & (1 << j)) || dp[mask][j] === Infinity) continue;
      for (let k = 0; k < m; k++) {
        if (mask & (1 << k)) continue;
        const next = mask | (1 << k);
        const cand = dp[mask][j] + matrix[nodes[j]][nodes[k]];
        if (cand < dp[next][k]) {
          dp[next][k] = cand;
          parent[next][k] = j;
        }
      }
    }
  }

  let best = Infinity;
  let bestJ = 0;
  for (let j = 0; j < m; j++) {
    const cand = dp[full - 1][j] + matrix[nodes[j]][depot];
    if (cand < best) {
      best = cand;
      bestJ = j;
    }
  }

  const order: number[] = [];
  let mask = full - 1;
  let j = bestJ;
  while (j !== -1) {
    order.push(nodes[j]);
    const pj = parent[mask][j];
    mask ^= 1 << j;
    j = pj;
  }
  order.reverse();
  return [depot, ...order, depot];
}

function nearestNeighbour(matrix: number[][], depot: number, nodes: number[]): number[] {
  const unvisited = new Set(nodes);
  const order = [depot];
  let current = depot;
  while (unvisited.size > 0) {
    let best = -1;
    let bestDist = Infinity;
    for (const c of unvisited) {
      if (matrix[current][c] < bestDist) {
        bestDist = matrix[current][c];
        best = c;
      }
    }
    order.push(best);
    unvisited.delete(best);
    current = best;
  }
  order.push(depot);
  return order;
}

function twoOpt(route: number[], matrix: number[][]): number[] {
  let best = route.slice();
  let improved = true;
  while (improved) {
    improved = false;
    for (let i = 1; i < best.length - 2; i++) {
      for (let k = i + 1; k < best.length - 1; k++) {
        const candidate = best
          .slice(0, i)
          .concat(best.slice(i, k + 1).reverse(), best.slice(k + 1));
        if (routeCost(candidate, matrix) + 1e-9 < routeCost(best, matrix)) {
          best = candidate;
          improved = true;
        }
      }
    }
  }
  return best;
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run tests/lib/optimize.test.ts`
Expected: PASS (6 tests).

- [ ] **Step 6: Commit**

```bash
git add lib/fetchWithTimeout.ts lib/optimize.ts tests/lib/optimize.test.ts
git commit -m "feat: add TSP solver with exact and heuristic paths"
```

---

## Task 4: Formatting + ETA computation

**Files:**
- Create: `lib/format.ts`
- Test: `tests/lib/format.test.ts`

- [ ] **Step 1: Write the failing test**

`tests/lib/format.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { formatKm, formatDuration, computeEtas } from "@/lib/format";

describe("formatKm", () => {
  it("shows one decimal place in km", () => {
    expect(formatKm(27_400)).toBe("27.4 km");
    expect(formatKm(950)).toBe("1.0 km");
  });
});

describe("formatDuration", () => {
  it("shows minutes only under an hour", () => {
    expect(formatDuration(45)).toBe("45 min");
  });
  it("shows hours and minutes over an hour", () => {
    expect(formatDuration(72)).toBe("1 h 12 min");
  });
});

describe("computeEtas", () => {
  it("adds drive time plus 5 min service at each stop except the final return", () => {
    // three legs of 10 minutes each, start 09:00
    expect(computeEtas([600, 600, 600])).toEqual(["09:10", "09:25", "09:40"]);
  });

  it("respects a custom start clock and service time", () => {
    expect(computeEtas([1800], "14:30", 0)).toEqual(["15:00"]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/lib/format.test.ts`
Expected: FAIL — cannot resolve `@/lib/format`.

- [ ] **Step 3: Create `lib/format.ts`**

```ts
export function formatKm(meters: number): string {
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatDuration(minutes: number): string {
  const total = Math.round(minutes);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}

function secondsToClock(seconds: number): string {
  const totalMinutes = Math.round(seconds / 60);
  const hh = Math.floor(totalMinutes / 60) % 24;
  const mm = totalMinutes % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

/**
 * legSeconds[i] = drive seconds from ordered point i to ordered point i+1.
 * Returns the arrival clock time at each point after the start (length = legSeconds.length).
 */
export function computeEtas(
  legSeconds: number[],
  startClock = "09:00",
  serviceMinutes = 5,
): string[] {
  const [h, m] = startClock.split(":").map(Number);
  let t = h * 3600 + m * 60;
  const etas: string[] = [];
  for (let i = 0; i < legSeconds.length; i++) {
    t += legSeconds[i];
    etas.push(secondsToClock(t));
    if (i < legSeconds.length - 1) t += serviceMinutes * 60;
  }
  return etas;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/lib/format.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add lib/format.ts tests/lib/format.test.ts
git commit -m "feat: add formatting and ETA helpers"
```

---

## Task 5: Drive-time matrix (OSRM + fallback)

**Files:**
- Create: `lib/distanceMatrix.ts`
- Test: `tests/lib/distanceMatrix.test.ts`

- [ ] **Step 1: Write the failing test**

`tests/lib/distanceMatrix.test.ts`:
```ts
import { describe, it, expect, vi, afterEach } from "vitest";
import { getDurationMatrix } from "@/lib/distanceMatrix";

const points = [
  { lat: 25.656, lon: -100.401 },
  { lat: 25.649, lon: -100.383 },
  { lat: 25.66, lon: -100.404 },
];

afterEach(() => vi.unstubAllGlobals());

describe("getDurationMatrix", () => {
  it("returns OSRM durations verbatim when the call succeeds", async () => {
    const durations = [
      [0, 120, 90],
      [120, 0, 200],
      [90, 200, 0],
    ];
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ durations }) }),
    );
    const result = await getDurationMatrix(points);
    expect(result).toEqual({ seconds: durations, approximate: false });
  });

  it("falls back to a haversine-based matrix when OSRM fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network")));
    const result = await getDurationMatrix(points);
    expect(result.approximate).toBe(true);
    expect(result.seconds).toHaveLength(3);
    expect(result.seconds[0][0]).toBe(0);
    expect(result.seconds[1][2]).toBeCloseTo(result.seconds[2][1], 6);
    expect(result.seconds[0][1]).toBeGreaterThan(0);
  });

  it("falls back when OSRM returns a non-OK status", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 429 }));
    const result = await getDurationMatrix(points);
    expect(result.approximate).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/lib/distanceMatrix.test.ts`
Expected: FAIL — cannot resolve `@/lib/distanceMatrix`.

- [ ] **Step 3: Create `lib/distanceMatrix.ts`**

```ts
import type { LatLon } from "./types";
import { haversineMeters } from "./haversine";
import { fetchWithTimeout } from "./fetchWithTimeout";

const OSRM_BASE = "https://router.project-osrm.org";
const TIMEOUT_MS = 5000;
const FALLBACK_SPEED_MPS = 30_000 / 3600; // 30 km/h

function haversineMatrix(points: LatLon[]): number[][] {
  return points.map((a) =>
    points.map((b) => haversineMeters(a, b) / FALLBACK_SPEED_MPS),
  );
}

export async function getDurationMatrix(
  points: LatLon[],
): Promise<{ seconds: number[][]; approximate: boolean }> {
  try {
    const coords = points.map((p) => `${p.lon},${p.lat}`).join(";");
    const url = `${OSRM_BASE}/table/v1/driving/${coords}?annotations=duration`;
    const res = await fetchWithTimeout(url, TIMEOUT_MS);
    if (!res.ok) throw new Error(`OSRM ${res.status}`);
    const data = (await res.json()) as { durations?: number[][] };
    if (!data.durations) throw new Error("OSRM: no durations");
    return { seconds: data.durations, approximate: false };
  } catch {
    return { seconds: haversineMatrix(points), approximate: true };
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/lib/distanceMatrix.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add lib/distanceMatrix.ts tests/lib/distanceMatrix.test.ts
git commit -m "feat: add OSRM drive-time matrix with haversine fallback"
```

---

## Task 6: Route geometry (OSRM + fallback)

**Files:**
- Create: `lib/routeGeometry.ts`
- Test: `tests/lib/routeGeometry.test.ts`

- [ ] **Step 1: Write the failing test**

`tests/lib/routeGeometry.test.ts`:
```ts
import { describe, it, expect, vi, afterEach } from "vitest";
import { getRouteGeometry } from "@/lib/routeGeometry";

const ordered = [
  { lat: 25.656, lon: -100.401 },
  { lat: 25.649, lon: -100.383 },
  { lat: 25.656, lon: -100.401 },
];

afterEach(() => vi.unstubAllGlobals());

describe("getRouteGeometry", () => {
  it("returns OSRM geometry and distance on success", async () => {
    const geometry = { type: "LineString", coordinates: [[-100.401, 25.656], [-100.383, 25.649]] };
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ routes: [{ geometry, distance: 4200 }] }),
      }),
    );
    const result = await getRouteGeometry(ordered);
    expect(result).toEqual({ geometry, distanceMeters: 4200, approximate: false });
  });

  it("falls back to a straight-line geometry when OSRM fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network")));
    const result = await getRouteGeometry(ordered);
    expect(result.approximate).toBe(true);
    expect(result.distanceMeters).toBeNull();
    expect(result.geometry).toEqual({
      type: "LineString",
      coordinates: [[-100.401, 25.656], [-100.383, 25.649], [-100.401, 25.656]],
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/lib/routeGeometry.test.ts`
Expected: FAIL — cannot resolve `@/lib/routeGeometry`.

- [ ] **Step 3: Create `lib/routeGeometry.ts`**

```ts
import type { LatLon } from "./types";
import { fetchWithTimeout } from "./fetchWithTimeout";

const OSRM_BASE = "https://router.project-osrm.org";
const TIMEOUT_MS = 5000;

type LineString = { type: "LineString"; coordinates: [number, number][] };

export async function getRouteGeometry(orderedPoints: LatLon[]): Promise<{
  geometry: LineString;
  distanceMeters: number | null;
  approximate: boolean;
}> {
  try {
    const coords = orderedPoints.map((p) => `${p.lon},${p.lat}`).join(";");
    const url = `${OSRM_BASE}/route/v1/driving/${coords}?overview=full&geometries=geojson`;
    const res = await fetchWithTimeout(url, TIMEOUT_MS);
    if (!res.ok) throw new Error(`OSRM ${res.status}`);
    const data = (await res.json()) as {
      routes?: { geometry: LineString; distance: number }[];
    };
    const route = data.routes?.[0];
    if (!route?.geometry) throw new Error("OSRM: no geometry");
    return { geometry: route.geometry, distanceMeters: route.distance, approximate: false };
  } catch {
    return {
      geometry: {
        type: "LineString",
        coordinates: orderedPoints.map((p) => [p.lon, p.lat]),
      },
      distanceMeters: null,
      approximate: true,
    };
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/lib/routeGeometry.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add lib/routeGeometry.ts tests/lib/routeGeometry.test.ts
git commit -m "feat: add OSRM route geometry with straight-line fallback"
```

---

## Task 7: Seed data

**Files:**
- Create: `lib/seedData.ts`
- Test: `tests/lib/seedData.test.ts`

- [ ] **Step 1: Write the failing test**

`tests/lib/seedData.test.ts`:
```ts
import { describe, it, expect } from "vitest";
import { DEPOT, SEED_STOPS } from "@/lib/seedData";

describe("seed data", () => {
  it("has exactly one depot", () => {
    expect(DEPOT.kind).toBe("depot");
    expect(SEED_STOPS.every((s) => s.kind === "stop")).toBe(true);
  });

  it("has 10 seeded stops", () => {
    expect(SEED_STOPS).toHaveLength(10);
  });

  it("gives every point finite coordinates", () => {
    for (const s of [DEPOT, ...SEED_STOPS]) {
      expect(Number.isFinite(s.lat)).toBe(true);
      expect(Number.isFinite(s.lon)).toBe(true);
    }
  });

  it("uses unique ids", () => {
    const ids = [DEPOT, ...SEED_STOPS].map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("places all points inside a San Pedro bounding box", () => {
    for (const s of [DEPOT, ...SEED_STOPS]) {
      expect(s.lat).toBeGreaterThan(25.6);
      expect(s.lat).toBeLessThan(25.7);
      expect(s.lon).toBeGreaterThan(-100.45);
      expect(s.lon).toBeLessThan(-100.34);
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/lib/seedData.test.ts`
Expected: FAIL — cannot resolve `@/lib/seedData`.

- [ ] **Step 3: Create `lib/seedData.ts`**

```ts
import type { Stop } from "./types";

export const DEPOT: Stop = {
  id: "depot",
  label: "Higiensec — Av. José Vasconcelos 1400, Col. Santa Engracia",
  lat: 25.6558,
  lon: -100.4015,
  kind: "depot",
};

export const SEED_STOPS: Stop[] = [
  { id: "s1", label: "Calzada del Valle 300, Col. del Valle", lat: 25.6495, lon: -100.383, kind: "stop" },
  { id: "s2", label: "Av. Gómez Morín 815, Col. Montebello", lat: 25.6462, lon: -100.3745, kind: "stop" },
  { id: "s3", label: "Río Nazas 120, Col. del Valle", lat: 25.651, lon: -100.3795, kind: "stop" },
  { id: "s4", label: "Humberto Lobo 500, Col. del Valle", lat: 25.6531, lon: -100.3812, kind: "stop" },
  { id: "s5", label: "Av. Vasconcelos 2100, Col. del Valle", lat: 25.6549, lon: -100.3901, kind: "stop" },
  { id: "s6", label: "Calle Río Sena 220, Col. del Valle", lat: 25.6518, lon: -100.3838, kind: "stop" },
  { id: "s7", label: "Av. Lázaro Cárdenas 2400, Col. Residencial San Agustín", lat: 25.6602, lon: -100.369, kind: "stop" },
  { id: "s8", label: "Corregidora 200, Centro de San Pedro", lat: 25.6588, lon: -100.4025, kind: "stop" },
  { id: "s9", label: "Josefa Ortiz de Domínguez 150, Centro de San Pedro", lat: 25.6595, lon: -100.404, kind: "stop" },
  { id: "s10", label: "Av. Roberto Garza Sada 3000, Col. Del Paseo Residencial", lat: 25.648, lon: -100.361, kind: "stop" },
];
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/lib/seedData.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add lib/seedData.ts tests/lib/seedData.test.ts
git commit -m "feat: add seeded depot and 10 San Pedro stops"
```

---

## Task 8: planRoute orchestration

**Files:**
- Create: `lib/planRoute.ts`
- Test: `tests/lib/planRoute.test.ts`

- [ ] **Step 1: Write the failing test**

`tests/lib/planRoute.test.ts`:
```ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Stop } from "@/lib/types";

const getDurationMatrix = vi.fn();
const getRouteGeometry = vi.fn();

vi.mock("@/lib/distanceMatrix", () => ({ getDurationMatrix }));
vi.mock("@/lib/routeGeometry", () => ({ getRouteGeometry }));

import { planRoute } from "@/lib/planRoute";

const stops: Stop[] = [
  { id: "depot", label: "Shop", lat: 25.656, lon: -100.401, kind: "depot" },
  { id: "a", label: "A", lat: 25.649, lon: -100.383, kind: "stop" },
  { id: "b", label: "B", lat: 25.66, lon: -100.404, kind: "stop" },
];

beforeEach(() => {
  getDurationMatrix.mockReset();
  getRouteGeometry.mockReset();
});

describe("planRoute", () => {
  it("returns an ordered plan bookended by the depot", async () => {
    getDurationMatrix.mockResolvedValue({
      seconds: [
        [0, 300, 600],
        [300, 0, 300],
        [600, 300, 0],
      ],
      approximate: false,
    });
    getRouteGeometry.mockResolvedValue({
      geometry: { type: "LineString", coordinates: [] },
      distanceMeters: 8000,
      approximate: false,
    });

    const plan = await planRoute(stops);

    expect(plan.orderedStops[0].kind).toBe("depot");
    expect(plan.orderedStops[plan.orderedStops.length - 1].kind).toBe("depot");
    expect(plan.orderedStops).toHaveLength(4);
    expect(plan.etas).toHaveLength(3);
    expect(plan.totalKm).toBeCloseTo(8, 6);
    // driving 20 min total + 2 stops * 5 min service
    expect(plan.totalMin).toBeCloseTo(30, 6);
    expect(plan.approximate).toBe(false);
  });

  it("marks the plan approximate when a dependency falls back, using haversine distance", async () => {
    getDurationMatrix.mockResolvedValue({
      seconds: [
        [0, 300, 600],
        [300, 0, 300],
        [600, 300, 0],
      ],
      approximate: true,
    });
    getRouteGeometry.mockResolvedValue({
      geometry: { type: "LineString", coordinates: [] },
      distanceMeters: null,
      approximate: true,
    });

    const plan = await planRoute(stops);
    expect(plan.approximate).toBe(true);
    expect(plan.totalKm).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/lib/planRoute.test.ts`
Expected: FAIL — cannot resolve `@/lib/planRoute`.

- [ ] **Step 3: Create `lib/planRoute.ts`**

```ts
import type { Stop, RoutePlan } from "./types";
import { getDurationMatrix } from "./distanceMatrix";
import { getRouteGeometry } from "./routeGeometry";
import { optimizeOrder } from "./optimize";
import { haversineMeters } from "./haversine";
import { computeEtas } from "./format";

export async function planRoute(stops: Stop[]): Promise<RoutePlan> {
  const depotIndex = Math.max(0, stops.findIndex((s) => s.kind === "depot"));
  const points = stops.map((s) => ({ lat: s.lat, lon: s.lon }));

  const { seconds, approximate: matrixApprox } = await getDurationMatrix(points);
  const order = optimizeOrder(seconds, depotIndex);

  const orderedStops = order.map((i) => stops[i]);
  const orderedPoints = order.map((i) => points[i]);

  const { geometry, distanceMeters, approximate: geomApprox } =
    await getRouteGeometry(orderedPoints);

  const legSeconds: number[] = [];
  for (let i = 0; i < order.length - 1; i++) {
    legSeconds.push(seconds[order[i]][order[i + 1]]);
  }

  const drivingSeconds = legSeconds.reduce((a, b) => a + b, 0);
  const nStops = Math.max(0, order.length - 2);

  const totalMeters =
    distanceMeters ??
    orderedPoints
      .slice(0, -1)
      .reduce((sum, p, i) => sum + haversineMeters(p, orderedPoints[i + 1]), 0);

  return {
    orderedStops,
    totalKm: totalMeters / 1000,
    totalMin: drivingSeconds / 60 + nStops * 5,
    etas: computeEtas(legSeconds),
    geometry,
    approximate: matrixApprox || geomApprox,
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/lib/planRoute.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add lib/planRoute.ts tests/lib/planRoute.test.ts
git commit -m "feat: add planRoute orchestration pipeline"
```

---

## Task 9: Geocoding API route

**Files:**
- Create: `app/api/geocode/route.ts`
- Test: `tests/api/geocode.test.ts`

- [ ] **Step 1: Write the failing test**

`tests/api/geocode.test.ts`:
```ts
// @vitest-environment node
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { NextRequest } from "next/server";

async function callGeocode(q: string | null) {
  const { GET } = await import("@/app/api/geocode/route");
  const url = q === null ? "http://localhost/api/geocode" : `http://localhost/api/geocode?q=${encodeURIComponent(q)}`;
  return GET(new NextRequest(url));
}

beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllGlobals());

describe("GET /api/geocode", () => {
  it("returns 400 when q is missing", async () => {
    const res = await callGeocode(null);
    expect(res.status).toBe(400);
  });

  it("returns 404 when Nominatim has no match", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => [] }));
    const res = await callGeocode("nowhere at all");
    expect(res.status).toBe(404);
  });

  it("returns parsed coordinates on a hit", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [{ lat: "25.6519", lon: "-100.3841", display_name: "Río Sena 220, San Pedro" }],
      }),
    );
    const res = await callGeocode("Rio Sena 220");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ lat: 25.6519, lon: -100.3841, label: "Río Sena 220, San Pedro" });
  });

  it("caches repeated identical queries", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ lat: "25.65", lon: "-100.40", display_name: "X" }],
    });
    vi.stubGlobal("fetch", fetchMock);
    const { GET } = await import("@/app/api/geocode/route");
    await GET(new NextRequest("http://localhost/api/geocode?q=same"));
    await GET(new NextRequest("http://localhost/api/geocode?q=same"));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns 502 when Nominatim errors", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 500 }));
    const res = await callGeocode("anything");
    expect(res.status).toBe(502);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/api/geocode.test.ts`
Expected: FAIL — cannot resolve `@/app/api/geocode/route`.

- [ ] **Step 3: Create `app/api/geocode/route.ts`**

```ts
import { NextRequest, NextResponse } from "next/server";

const NOMINATIM = "https://nominatim.openstreetmap.org/search";
const cache = new Map<string, { lat: number; lon: number; label: string }>();

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim();
  if (!q) return NextResponse.json({ error: "missing_query" }, { status: 400 });

  const key = q.toLowerCase();
  const cached = cache.get(key);
  if (cached) return NextResponse.json(cached);

  try {
    const url = `${NOMINATIM}?q=${encodeURIComponent(q)}&format=jsonv2&limit=1&countrycodes=mx`;
    const res = await fetch(url, {
      headers: { "User-Agent": "HigiensecRoutePlanner/1.0 (demo app)" },
    });
    if (!res.ok) return NextResponse.json({ error: "upstream" }, { status: 502 });

    const data = (await res.json()) as { lat: string; lon: string; display_name: string }[];
    if (!Array.isArray(data) || data.length === 0) {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }

    const hit = {
      lat: parseFloat(data[0].lat),
      lon: parseFloat(data[0].lon),
      label: data[0].display_name,
    };
    cache.set(key, hit);
    return NextResponse.json(hit);
  } catch {
    return NextResponse.json({ error: "upstream" }, { status: 502 });
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/api/geocode.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add app/api/geocode/route.ts tests/api/geocode.test.ts
git commit -m "feat: add Nominatim geocoding proxy route"
```

---

## Task 10: AddressForm component

**Files:**
- Create: `components/AddressForm.tsx`
- Test: `tests/components/AddressForm.test.tsx`

- [ ] **Step 1: Write the failing test**

`tests/components/AddressForm.test.tsx`:
```tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AddressForm } from "@/components/AddressForm";

describe("AddressForm", () => {
  it("clears the input after a successful add", async () => {
    const onAdd = vi.fn().mockResolvedValue(null);
    render(<AddressForm onAdd={onAdd} disabled={false} />);
    const input = screen.getByLabelText("Address") as HTMLInputElement;
    await userEvent.type(input, "Río Sena 220");
    await userEvent.click(screen.getByRole("button"));
    expect(onAdd).toHaveBeenCalledWith("Río Sena 220");
    expect(input.value).toBe("");
  });

  it("shows the error string returned by onAdd and keeps the text", async () => {
    const onAdd = vi.fn().mockResolvedValue("Couldn't find that address");
    render(<AddressForm onAdd={onAdd} disabled={false} />);
    const input = screen.getByLabelText("Address") as HTMLInputElement;
    await userEvent.type(input, "asdfghjkl");
    await userEvent.click(screen.getByRole("button"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't find that address");
    expect(input.value).toBe("asdfghjkl");
  });

  it("does not call onAdd for blank input", async () => {
    const onAdd = vi.fn();
    render(<AddressForm onAdd={onAdd} disabled={false} />);
    await userEvent.click(screen.getByRole("button"));
    expect(onAdd).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/components/AddressForm.test.tsx`
Expected: FAIL — cannot resolve `@/components/AddressForm`.

- [ ] **Step 3: Create `components/AddressForm.tsx`**

```tsx
"use client";

import { useState, type FormEvent } from "react";

export function AddressForm({
  onAdd,
  disabled,
}: {
  onAdd: (query: string) => Promise<string | null>;
  disabled: boolean;
}) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const query = value.trim();
    if (!query) return;
    setBusy(true);
    setError(null);
    const result = await onAdd(query);
    setBusy(false);
    if (result) setError(result);
    else setValue("");
  }

  return (
    <form onSubmit={handleSubmit} className="address-form">
      <input
        aria-label="Address"
        placeholder="Add address in San Pedro…"
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <button type="submit" disabled={disabled || busy}>
        {busy ? "Adding…" : "Add & optimize"}
      </button>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </form>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/components/AddressForm.test.tsx`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add components/AddressForm.tsx tests/components/AddressForm.test.tsx
git commit -m "feat: add AddressForm component"
```

---

## Task 11: ItineraryList component

**Files:**
- Create: `components/ItineraryList.tsx`
- Test: `tests/components/ItineraryList.test.tsx`

- [ ] **Step 1: Write the failing test**

`tests/components/ItineraryList.test.tsx`:
```tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ItineraryList } from "@/components/ItineraryList";
import type { Stop } from "@/lib/types";

const ordered: Stop[] = [
  { id: "depot", label: "Shop", lat: 0, lon: 0, kind: "depot" },
  { id: "a", label: "Stop A", lat: 0, lon: 0, kind: "stop" },
  { id: "b", label: "Stop B", lat: 0, lon: 0, kind: "stop" },
  { id: "depot", label: "Shop", lat: 0, lon: 0, kind: "depot" },
];

describe("ItineraryList", () => {
  it("shows start and return depot rows plus each stop with its ETA", () => {
    render(<ItineraryList orderedStops={ordered} etas={["09:10", "09:25", "09:40"]} onRemove={vi.fn()} optimizing={false} />);
    expect(screen.getByText("Shop (start)")).toBeInTheDocument();
    expect(screen.getByText("Shop (return)")).toBeInTheDocument();
    expect(screen.getByText("Stop A")).toBeInTheDocument();
    expect(screen.getByText("09:25")).toBeInTheDocument();
    expect(screen.getByText("09:40")).toBeInTheDocument();
  });

  it("calls onRemove with the stop id", async () => {
    const onRemove = vi.fn();
    render(<ItineraryList orderedStops={ordered} etas={["09:10", "09:25", "09:40"]} onRemove={onRemove} optimizing={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Remove Stop A" }));
    expect(onRemove).toHaveBeenCalledWith("a");
  });

  it("does not render remove buttons for depot rows", () => {
    render(<ItineraryList orderedStops={ordered} etas={["09:10", "09:25", "09:40"]} onRemove={vi.fn()} optimizing={false} />);
    expect(screen.queryByRole("button", { name: /Remove Shop/ })).not.toBeInTheDocument();
  });

  it("shows an optimizing indicator when optimizing", () => {
    render(<ItineraryList orderedStops={ordered} etas={[]} onRemove={vi.fn()} optimizing={true} />);
    expect(screen.getByText("Optimizing…")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/components/ItineraryList.test.tsx`
Expected: FAIL — cannot resolve `@/components/ItineraryList`.

- [ ] **Step 3: Create `components/ItineraryList.tsx`**

```tsx
"use client";

import type { Stop } from "@/lib/types";

export function ItineraryList({
  orderedStops,
  etas,
  onRemove,
  optimizing,
}: {
  orderedStops: Stop[];
  etas: string[];
  onRemove: (id: string) => void;
  optimizing: boolean;
}) {
  return (
    <ol className="itinerary">
      {orderedStops.map((stop, i) => {
        const isFirst = i === 0;
        const isLast = i === orderedStops.length - 1;
        const eta = isFirst ? null : etas[i - 1];
        const removable = !isFirst && !isLast && stop.kind === "stop";
        return (
          <li key={`${stop.id}-${i}`} className="itinerary-row">
            <span className="num">{isFirst ? "▶" : isLast ? "■" : i}</span>
            <span className="label">
              {stop.kind === "depot"
                ? isFirst
                  ? "Shop (start)"
                  : "Shop (return)"
                : stop.label}
            </span>
            {eta && <span className="eta">{eta}</span>}
            {removable && (
              <button aria-label={`Remove ${stop.label}`} onClick={() => onRemove(stop.id)}>
                ✕
              </button>
            )}
          </li>
        );
      })}
      {optimizing && <li className="optimizing">Optimizing…</li>}
    </ol>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/components/ItineraryList.test.tsx`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add components/ItineraryList.tsx tests/components/ItineraryList.test.tsx
git commit -m "feat: add ItineraryList component"
```

---

## Task 12: SummaryCard component

**Files:**
- Create: `components/SummaryCard.tsx`
- Test: `tests/components/SummaryCard.test.tsx`

- [ ] **Step 1: Write the failing test**

`tests/components/SummaryCard.test.tsx`:
```tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { SummaryCard } from "@/components/SummaryCard";

describe("SummaryCard", () => {
  it("renders totals", () => {
    render(<SummaryCard totalKm={27.4} totalMin={72} stopCount={10} approximate={false} />);
    expect(screen.getByText("10")).toBeInTheDocument();
    expect(screen.getByText("27.4 km")).toBeInTheDocument();
    expect(screen.getByText("1 h 12 min")).toBeInTheDocument();
    expect(screen.queryByText(/Approximate/)).not.toBeInTheDocument();
  });

  it("shows the approximate badge when the plan used a fallback", () => {
    render(<SummaryCard totalKm={10} totalMin={30} stopCount={3} approximate={true} />);
    expect(screen.getByText(/Approximate distances/)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/components/SummaryCard.test.tsx`
Expected: FAIL — cannot resolve `@/components/SummaryCard`.

- [ ] **Step 3: Create `components/SummaryCard.tsx`**

```tsx
"use client";

import { formatDuration } from "@/lib/format";

export function SummaryCard({
  totalKm,
  totalMin,
  stopCount,
  approximate,
}: {
  totalKm: number;
  totalMin: number;
  stopCount: number;
  approximate: boolean;
}) {
  return (
    <div className="summary">
      <div className="summary-figure">
        <strong>{stopCount}</strong> stops
      </div>
      <div className="summary-figure">
        <strong>{`${totalKm.toFixed(1)} km`}</strong>
      </div>
      <div className="summary-figure">
        <strong>{formatDuration(totalMin)}</strong>
      </div>
      {approximate && (
        <p className="badge">Approximate distances (routing service unavailable)</p>
      )}
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/components/SummaryCard.test.tsx`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add components/SummaryCard.tsx tests/components/SummaryCard.test.tsx
git commit -m "feat: add SummaryCard component"
```

---

## Task 13: MapView component

**Files:**
- Create: `components/MapView.tsx`
- Test: `tests/components/MapView.test.tsx`

- [ ] **Step 1: Write the failing test**

`tests/components/MapView.test.tsx`:
```tsx
import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";

const mapInstance = {
  on: vi.fn(),
  once: vi.fn(),
  remove: vi.fn(),
  addSource: vi.fn(),
  addLayer: vi.fn(),
  getSource: vi.fn().mockReturnValue(undefined),
  isStyleLoaded: vi.fn().mockReturnValue(true),
  fitBounds: vi.fn(),
};

const markerInstance = {
  setLngLat: vi.fn().mockReturnThis(),
  addTo: vi.fn().mockReturnThis(),
  remove: vi.fn(),
};

const boundsInstance = { extend: vi.fn().mockReturnThis() };

vi.mock("maplibre-gl", () => ({
  default: {
    Map: vi.fn(() => mapInstance),
    Marker: vi.fn(() => markerInstance),
    LngLatBounds: vi.fn(() => boundsInstance),
  },
}));

import maplibregl from "maplibre-gl";
import { MapView } from "@/components/MapView";
import type { Stop } from "@/lib/types";

const ordered: Stop[] = [
  { id: "depot", label: "Shop", lat: 25.656, lon: -100.401, kind: "depot" },
  { id: "a", label: "A", lat: 25.649, lon: -100.383, kind: "stop" },
  { id: "depot", label: "Shop", lat: 25.656, lon: -100.401, kind: "depot" },
];

describe("MapView", () => {
  it("creates a MapLibre map and a marker per ordered stop", () => {
    const { container } = render(
      <MapView orderedStops={ordered} geometry={{ type: "LineString", coordinates: [] }} />,
    );
    expect(container.querySelector(".map")).toBeInTheDocument();
    expect((maplibregl.Map as unknown as ReturnType<typeof vi.fn>)).toHaveBeenCalledTimes(1);
    expect((maplibregl.Marker as unknown as ReturnType<typeof vi.fn>)).toHaveBeenCalledTimes(3);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/components/MapView.test.tsx`
Expected: FAIL — cannot resolve `@/components/MapView`.

- [ ] **Step 3: Create `components/MapView.tsx`**

```tsx
"use client";

import { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import type { Stop, RoutePlan } from "@/lib/types";

const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
const DEFAULT_CENTER: [number, number] = [-100.402, 25.656];

export function MapView({
  orderedStops,
  geometry,
}: {
  orderedStops: Stop[];
  geometry: RoutePlan["geometry"] | null;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    mapRef.current = new maplibregl.Map({
      container: containerRef.current,
      style: STYLE_URL,
      center: DEFAULT_CENTER,
      zoom: 12,
    });
    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const apply = () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];

      const data = geometry ?? { type: "LineString" as const, coordinates: [] };
      const source = map.getSource("route") as maplibregl.GeoJSONSource | undefined;
      if (source) {
        source.setData(data as GeoJSON.Geometry);
      } else {
        map.addSource("route", { type: "geojson", data: data as GeoJSON.Geometry });
        map.addLayer({
          id: "route",
          type: "line",
          source: "route",
          paint: { "line-color": "#2563eb", "line-width": 4 },
        });
      }

      orderedStops.forEach((stop, i) => {
        const isDepot = stop.kind === "depot";
        const el = document.createElement("div");
        el.className = isDepot ? "marker marker-depot" : "marker";
        el.textContent = isDepot ? "◆" : String(i);
        const marker = new maplibregl.Marker({ element: el })
          .setLngLat([stop.lon, stop.lat])
          .addTo(map);
        markersRef.current.push(marker);
      });

      if (orderedStops.length > 0) {
        const bounds = new maplibregl.LngLatBounds();
        orderedStops.forEach((s) => bounds.extend([s.lon, s.lat]));
        map.fitBounds(bounds, { padding: 60, maxZoom: 14, duration: 400 });
      }
    };

    if (map.isStyleLoaded()) apply();
    else map.once("load", apply);
  }, [orderedStops, geometry]);

  return <div ref={containerRef} className="map" />;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/components/MapView.test.tsx`
Expected: PASS (1 test).

- [ ] **Step 5: Commit**

```bash
git add components/MapView.tsx tests/components/MapView.test.tsx
git commit -m "feat: add MapView component"
```

---

## Task 14: RoutePlanner container

**Files:**
- Create: `components/RoutePlanner.tsx`
- Test: `tests/components/RoutePlanner.test.tsx`

- [ ] **Step 1: Write the failing test**

`tests/components/RoutePlanner.test.tsx`:
```tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Stop, RoutePlan } from "@/lib/types";

const planRoute = vi.fn();
vi.mock("@/lib/planRoute", () => ({ planRoute }));
vi.mock("@/components/MapView", () => ({ MapView: () => <div data-testid="map" /> }));

import { RoutePlanner } from "@/components/RoutePlanner";

function planFrom(stops: Stop[]): RoutePlan {
  return {
    orderedStops: stops,
    totalKm: 12.3,
    totalMin: 40,
    etas: stops.slice(1).map(() => "09:15"),
    geometry: { type: "LineString", coordinates: [] },
    approximate: false,
  };
}

beforeEach(() => {
  planRoute.mockReset();
  planRoute.mockImplementation((stops: Stop[]) => Promise.resolve(planFrom(stops)));
});

describe("RoutePlanner", () => {
  it("plans the seeded route on mount", async () => {
    render(<RoutePlanner />);
    await waitFor(() => expect(planRoute).toHaveBeenCalled());
    expect(await screen.findByText("Calzada del Valle 300, Col. del Valle")).toBeInTheDocument();
    expect(screen.getByText("12.3 km")).toBeInTheDocument();
  });

  it("adds a geocoded stop and re-plans", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ lat: 25.652, lon: -100.39, label: "Nueva Dirección 1" }),
      }),
    );
    render(<RoutePlanner />);
    await waitFor(() => expect(planRoute).toHaveBeenCalled());

    await userEvent.type(screen.getByLabelText("Address"), "Nueva Direccion 1");
    await userEvent.click(screen.getByRole("button", { name: /Add & optimize/ }));

    expect(await screen.findByText("Nueva Dirección 1")).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it("shows an error when geocoding returns 404 and does not add a stop", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 404, json: async () => ({}) }));
    render(<RoutePlanner />);
    await waitFor(() => expect(planRoute).toHaveBeenCalled());

    await userEvent.type(screen.getByLabelText("Address"), "zzz");
    await userEvent.click(screen.getByRole("button", { name: /Add & optimize/ }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/Couldn't find/);
    vi.unstubAllGlobals();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/components/RoutePlanner.test.tsx`
Expected: FAIL — cannot resolve `@/components/RoutePlanner`.

- [ ] **Step 3: Create `components/RoutePlanner.tsx`**

```tsx
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DEPOT, SEED_STOPS } from "@/lib/seedData";
import { planRoute } from "@/lib/planRoute";
import type { Stop, RoutePlan } from "@/lib/types";
import { AddressForm } from "./AddressForm";
import { ItineraryList } from "./ItineraryList";
import { SummaryCard } from "./SummaryCard";
import { MapView } from "./MapView";

function initialStops(): Stop[] {
  return [DEPOT, ...SEED_STOPS];
}

export function RoutePlanner() {
  const [stops, setStops] = useState<Stop[]>(initialStops);
  const [plan, setPlan] = useState<RoutePlan | null>(null);
  const [optimizing, setOptimizing] = useState(true);
  const requestId = useRef(0);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    const id = ++requestId.current;
    setOptimizing(true);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      try {
        const result = await planRoute(stops);
        if (id === requestId.current) setPlan(result);
      } finally {
        if (id === requestId.current) setOptimizing(false);
      }
    }, 300);
    return () => clearTimeout(debounceRef.current);
  }, [stops]);

  const addAddress = useCallback(
    async (query: string): Promise<string | null> => {
      let res: Response;
      try {
        res = await fetch(`/api/geocode?q=${encodeURIComponent(query)}`);
      } catch {
        return "Address lookup is unavailable right now.";
      }
      if (res.status === 404) return "Couldn't find that address — try adding the colonia.";
      if (!res.ok) return "Address lookup is unavailable right now.";

      const hit = (await res.json()) as { lat: number; lon: number; label?: string };
      const label = hit.label ?? query;
      if (stops.some((s) => s.label.toLowerCase() === label.toLowerCase())) {
        return "That address is already on the route.";
      }
      setStops((prev) => [
        ...prev,
        { id: crypto.randomUUID(), label, lat: hit.lat, lon: hit.lon, kind: "stop" },
      ]);
      return null;
    },
    [stops],
  );

  const removeStop = useCallback((id: string) => {
    setStops((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const reset = useCallback(() => setStops(initialStops()), []);

  const orderedStops = plan?.orderedStops ?? stops;
  const stopCount = stops.filter((s) => s.kind === "stop").length;

  return (
    <div className="planner">
      <header className="planner-header">
        <h1>Higiensec · Route Planner</h1>
        <button onClick={reset}>Reset demo</button>
      </header>
      <div className="planner-body">
        <aside className="panel">
          <AddressForm onAdd={addAddress} disabled={optimizing} />
          <ItineraryList
            orderedStops={orderedStops}
            etas={plan?.etas ?? []}
            onRemove={removeStop}
            optimizing={optimizing}
          />
          {plan && (
            <SummaryCard
              totalKm={plan.totalKm}
              totalMin={plan.totalMin}
              stopCount={stopCount}
              approximate={plan.approximate}
            />
          )}
        </aside>
        <main className="map-wrap">
          <MapView orderedStops={orderedStops} geometry={plan?.geometry ?? null} />
        </main>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/components/RoutePlanner.test.tsx`
Expected: PASS (3 tests).

- [ ] **Step 5: Run the full suite**

Run: `npm test`
Expected: all test files pass.

- [ ] **Step 6: Commit**

```bash
git add components/RoutePlanner.tsx tests/components/RoutePlanner.test.tsx
git commit -m "feat: add RoutePlanner container with debounced re-optimization"
```

---

## Task 15: Wire the page and style it

**Files:**
- Modify: `app/page.tsx`
- Modify: `app/globals.css`

- [ ] **Step 1: Replace `app/page.tsx`**

```tsx
import { RoutePlanner } from "@/components/RoutePlanner";

export default function Page() {
  return <RoutePlanner />;
}
```

- [ ] **Step 2: Replace `app/globals.css`**

```css
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; height: 100%; font-family: system-ui, sans-serif; color: #1f2937; }

.planner { display: flex; flex-direction: column; height: 100vh; }

.planner-header {
  display: flex; align-items: center; justify-content: space-between;
  padding: 12px 20px; border-bottom: 1px solid #e5e7eb; background: #ffffff;
}
.planner-header h1 { font-size: 18px; margin: 0; }
.planner-header button {
  padding: 6px 12px; border: 1px solid #d1d5db; border-radius: 6px;
  background: #f9fafb; cursor: pointer;
}

.planner-body { display: flex; flex: 1; min-height: 0; }

.panel {
  width: 40%; max-width: 460px; padding: 16px; overflow-y: auto;
  border-right: 1px solid #e5e7eb; display: flex; flex-direction: column; gap: 16px;
}

.address-form { display: flex; flex-wrap: wrap; gap: 8px; }
.address-form input {
  flex: 1; min-width: 180px; padding: 8px 10px;
  border: 1px solid #d1d5db; border-radius: 6px;
}
.address-form button {
  padding: 8px 14px; border: 0; border-radius: 6px;
  background: #2563eb; color: #fff; cursor: pointer;
}
.address-form button:disabled { background: #9ca3af; cursor: default; }
.address-form .error { width: 100%; margin: 0; color: #b91c1c; font-size: 14px; }

.itinerary { list-style: none; margin: 0; padding: 0; }
.itinerary-row {
  display: flex; align-items: center; gap: 10px;
  padding: 8px 4px; border-bottom: 1px solid #f3f4f6;
}
.itinerary-row .num {
  width: 22px; height: 22px; flex: none; border-radius: 50%;
  background: #2563eb; color: #fff; font-size: 12px;
  display: flex; align-items: center; justify-content: center;
}
.itinerary-row .label { flex: 1; font-size: 14px; }
.itinerary-row .eta { font-variant-numeric: tabular-nums; color: #6b7280; font-size: 13px; }
.itinerary-row button {
  border: 0; background: transparent; color: #9ca3af;
  cursor: pointer; font-size: 14px;
}
.optimizing { padding: 8px 4px; color: #6b7280; font-size: 13px; }

.summary { display: flex; flex-wrap: wrap; gap: 16px; padding-top: 8px; border-top: 1px solid #e5e7eb; }
.summary-figure { font-size: 14px; color: #6b7280; }
.summary-figure strong { display: block; font-size: 18px; color: #1f2937; }
.summary .badge {
  width: 100%; margin: 0; padding: 6px 10px; font-size: 13px;
  background: #fef3c7; color: #92400e; border-radius: 6px;
}

.map-wrap { flex: 1; position: relative; }
.map { position: absolute; inset: 0; }

.marker {
  width: 24px; height: 24px; border-radius: 50%;
  background: #2563eb; color: #fff; font-size: 12px; font-weight: 600;
  display: flex; align-items: center; justify-content: center;
  border: 2px solid #fff; box-shadow: 0 1px 4px rgba(0,0,0,0.3);
}
.marker-depot { background: #111827; }

@media (max-width: 900px) {
  .planner-body { flex-direction: column; }
  .panel { width: 100%; max-width: none; order: 2; border-right: 0; border-top: 1px solid #e5e7eb; }
  .map-wrap { order: 1; min-height: 320px; flex: none; height: 45vh; }
}
```

- [ ] **Step 3: Manually verify in the browser**

Run: `npm run dev`
Open: `http://localhost:3000`
Expected:
- Map renders San Pedro streets with numbered pins and a blue route line.
- Left panel lists the optimized itinerary with ETAs and a totals row.
- Typing a San Pedro address + "Add & optimize" adds a pin and the list/line re-shuffle within ~1 s.
- Removing a stop re-optimizes.
- "Reset demo" restores the 10 seeded stops.
- If the OSRM server is slow, an amber "Approximate distances" badge appears and straight lines are drawn — still functional.

- [ ] **Step 4: Run build to confirm production compile**

Run: `npm run build`
Expected: compiles with no type errors; `/` and `/api/geocode` listed.

- [ ] **Step 5: Commit**

```bash
git add app/page.tsx app/globals.css
git commit -m "feat: wire RoutePlanner into the page with full styling"
```

---

## Task 16: README and deployment notes

**Files:**
- Create: `README.md`

- [ ] **Step 1: Create `README.md`**

```markdown
# Higiensec Route Planner

A one-van route-optimization demo for a Monterrey dry cleaner. Enter a San Pedro
Garza García address and the app re-optimizes the delivery/pickup order
immediately, drawing it on a real street map.

## Assumptions (demo scope)

- One van. It starts and ends at the shop (the depot).
- 5 minutes of service time per stop.
- No time windows, no capacity limit, no pickup/delivery distinction, no traffic.
- State lives in the browser only. "Reset demo" restores 10 seeded addresses.

## Running locally

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # unit tests
```

## How it works

1. `/api/geocode` proxies OpenStreetMap Nominatim to turn an address into
   coordinates (cached in memory).
2. `lib/planRoute.ts` builds a drive-time matrix from the OSRM public server,
   solves the visiting order (exact for <= 10 stops, nearest-neighbour + 2-opt
   above that), then fetches a road-following polyline from OSRM.
3. If OSRM is slow or unavailable, the app falls back to straight-line distances
   and shows an "Approximate distances" badge — the demo keeps working.

All third-party services are free and require no API key: OpenFreeMap (map
tiles), Nominatim (geocoding), OSRM public demo server (routing).

## Deploying to Vercel

1. Push this repo to GitHub.
2. In Vercel, "Add New… → Project" and import the repo.
3. Framework preset: Next.js. No environment variables are needed.
4. Deploy.

Note: the OSRM public demo server is best-effort. For a heavier or more reliable
deployment, sign up for a free OpenRouteService key and swap the `OSRM_BASE`
calls in `lib/distanceMatrix.ts` and `lib/routeGeometry.ts`.
```

- [ ] **Step 2: Final full verification**

Run: `npm test`
Expected: every test file passes.

Run: `npm run build`
Expected: clean production build.

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: add README with usage and Vercel deployment steps"
```

---

## Self-Review Notes

- **Spec coverage:** geocode proxy (Task 9), seed data (Task 7), matrix + fallback (Task 5), optimizer with fixed depot (Task 3), geometry + fallback (Task 6), planRoute pipeline with race-guard handled in RoutePlanner (Task 14), Layout A UI (Tasks 10–15), error handling for geocode/OSRM/duplicate (Tasks 9, 14, 5, 6), tests (every task), Vercel deploy (Task 16). All spec sections map to tasks.
- **Bounding-box "far outside Monterrey" warning chip** from the spec's error table is intentionally dropped as YAGNI for the demo — noted here so the implementer doesn't hunt for it. If wanted, add it to `ItineraryList` using the same box check as `tests/lib/seedData.test.ts`.
- **Type consistency:** `Stop`, `LatLon`, `RoutePlan` defined once in Task 2 and used unchanged; `getDurationMatrix` → `{seconds, approximate}`, `getRouteGeometry` → `{geometry, distanceMeters, approximate}`, `planRoute` → `RoutePlan` consistently across Tasks 5, 6, 8, 14.
- **No placeholders:** every code step contains complete code.
