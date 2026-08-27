export interface LatLon {
  lat: number;
  lon: number;
}

export interface Stop extends LatLon {
  id: string;
  label: string;
  kind: "depot" | "stop";
}

export interface RoutePlan {
  /** Ordered visit list, starting and ending with the depot. */
  orderedStops: Stop[];
  /** Total driving distance in kilometres. */
  totalKm: number;
  /** Total time in minutes: driving + 5 min service per stop. */
  totalMin: number;
  /** etas[i] is the arrival clock time ("HH:MM") at orderedStops[i + 1]. Length = orderedStops.length - 1. */
  etas: string[];
  /** GeoJSON LineString for the map. */
  geometry: { type: "LineString"; coordinates: [number, number][] };
  /** True if any drive time or geometry came from an offline fallback. */
  approximate: boolean;
}
