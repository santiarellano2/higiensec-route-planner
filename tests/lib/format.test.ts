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
    expect(computeEtas([600, 600, 600])).toEqual(["09:10", "09:25", "09:40"]);
  });

  it("respects a custom start clock and service time", () => {
    expect(computeEtas([1800], "14:30", 0)).toEqual(["15:00"]);
  });
});
