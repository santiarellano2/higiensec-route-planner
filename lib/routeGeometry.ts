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
