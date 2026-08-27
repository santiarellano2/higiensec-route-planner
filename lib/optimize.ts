export function routeCost(route: number[], matrix: number[][]): number {
  let cost = 0;
  for (let i = 0; i < route.length - 1; i++) cost += matrix[route[i]][route[i + 1]];
  return cost;
}

export function optimizeOrder(matrix: number[][], depotIndex = 0): number[] {
  const n = matrix.length;
  if (n <= 1) return [depotIndex];

  const nodes = [...Array(n).keys()].filter((i) => i !== depotIndex);
  if (nodes.length === 1) return [depotIndex, nodes[0], depotIndex];
  if (nodes.length <= 10) return heldKarp(matrix, depotIndex, nodes);

  return twoOpt(nearestNeighbour(matrix, depotIndex, nodes), matrix);
}

function heldKarp(matrix: number[][], depot: number, nodes: number[]): number[] {
  const m = nodes.length;
  const full = 1 << m;
  const dp: number[][] = Array.from({ length: full }, () => new Array(m).fill(Infinity));
  const parent: number[][] = Array.from({ length: full }, () => new Array(m).fill(-1));

  for (let j = 0; j < m; j++) dp[1 << j][j] = matrix[depot][nodes[j]];

  for (let mask = 0; mask < full; mask++) {
    for (let j = 0; j < m; j++) {
      if (!(mask & (1 << j)) || dp[mask][j] === Infinity) continue;
      for (let k = 0; k < m; k++) {
        if (mask & (1 << k)) continue;
        const next = mask | (1 << k);
        const cand = dp[mask][j] + matrix[nodes[j]][nodes[k]];
        if (cand < dp[next][k]) {
          dp[next][k] = cand;
          parent[next][k] = j;
        }
      }
    }
  }

  let best = Infinity;
  let bestJ = 0;
  for (let j = 0; j < m; j++) {
    const cand = dp[full - 1][j] + matrix[nodes[j]][depot];
    if (cand < best) {
      best = cand;
      bestJ = j;
    }
  }

  const order: number[] = [];
  let mask = full - 1;
  let j = bestJ;
  while (j !== -1) {
    order.push(nodes[j]);
    const pj = parent[mask][j];
    mask ^= 1 << j;
    j = pj;
  }
  order.reverse();
  return [depot, ...order, depot];
}

function nearestNeighbour(matrix: number[][], depot: number, nodes: number[]): number[] {
  const unvisited = new Set(nodes);
  const order = [depot];
  let current = depot;
  while (unvisited.size > 0) {
    let best = -1;
    let bestDist = Infinity;
    for (const c of unvisited) {
      if (matrix[current][c] < bestDist) {
        bestDist = matrix[current][c];
        best = c;
      }
    }
    order.push(best);
    unvisited.delete(best);
    current = best;
  }
  order.push(depot);
  return order;
}

function twoOpt(route: number[], matrix: number[][]): number[] {
  let best = route.slice();
  let improved = true;
  while (improved) {
    improved = false;
    for (let i = 1; i < best.length - 2; i++) {
      for (let k = i + 1; k < best.length - 1; k++) {
        const candidate = best
          .slice(0, i)
          .concat(best.slice(i, k + 1).reverse(), best.slice(k + 1));
        if (routeCost(candidate, matrix) + 1e-9 < routeCost(best, matrix)) {
          best = candidate;
          improved = true;
        }
      }
    }
  }
  return best;
}
