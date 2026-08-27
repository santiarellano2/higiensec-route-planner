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
