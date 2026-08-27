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
