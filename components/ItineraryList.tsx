"use client";

import type { Stop } from "@/lib/types";

export function ItineraryList({
  orderedStops,
  etas,
  onRemove,
  optimizing,
}: {
  orderedStops: Stop[];
  etas: string[];
  onRemove: (id: string) => void;
  optimizing: boolean;
}) {
  return (
    <ol className="itinerary">
      {orderedStops.map((stop, i) => {
        const isFirst = i === 0;
        const isLast = i === orderedStops.length - 1;
        const eta = isFirst ? null : etas[i - 1];
        const removable = !isFirst && !isLast && stop.kind === "stop";
        return (
          <li key={`${stop.id}-${i}`} className="itinerary-row">
            <span className="num">{isFirst ? "▶" : isLast ? "■" : i}</span>
            <span className="label">
              {stop.kind === "depot"
                ? isFirst
                  ? "Shop (start)"
                  : "Shop (return)"
                : stop.label}
            </span>
            {eta && <span className="eta">{eta}</span>}
            {removable && (
              <button aria-label={`Remove ${stop.label}`} onClick={() => onRemove(stop.id)}>
                ✕
              </button>
            )}
          </li>
        );
      })}
      {optimizing && <li className="optimizing">Optimizing…</li>}
    </ol>
  );
}
