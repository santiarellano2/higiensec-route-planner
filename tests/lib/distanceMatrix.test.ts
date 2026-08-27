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
