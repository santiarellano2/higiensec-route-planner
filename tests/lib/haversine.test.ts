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
