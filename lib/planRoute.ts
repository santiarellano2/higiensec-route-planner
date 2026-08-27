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
