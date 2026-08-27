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
    const data = (await res.json()) as { durations?: (number | null)[][] };
    if (!data.durations) throw new Error("OSRM: no durations");
    // OSRM sends null for unroutable pairs; fall back rather than treat as 0.
    if (data.durations.some((row) => row.some((v) => v == null))) {
      throw new Error("OSRM: unroutable pair");
    }
    return { seconds: data.durations as number[][], approximate: false };
  } catch {
    return { seconds: haversineMatrix(points), approximate: true };
  }
}
