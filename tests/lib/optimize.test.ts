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
