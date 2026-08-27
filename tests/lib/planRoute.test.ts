import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Stop } from "@/lib/types";

const { getDurationMatrix, getRouteGeometry } = vi.hoisted(() => ({
  getDurationMatrix: vi.fn(),
  getRouteGeometry: vi.fn(),
}));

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
