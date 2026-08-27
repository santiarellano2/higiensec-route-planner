"use client";

import { formatDuration } from "@/lib/format";

export function SummaryCard({
  totalKm,
  totalMin,
  stopCount,
  approximate,
}: {
  totalKm: number;
  totalMin: number;
  stopCount: number;
  approximate: boolean;
}) {
  return (
    <div className="summary">
      <div className="summary-figure">
        <strong>{stopCount}</strong> stops
      </div>
      <div className="summary-figure">
        <strong>{`${totalKm.toFixed(1)} km`}</strong>
      </div>
      <div className="summary-figure">
        <strong>{formatDuration(totalMin)}</strong>
      </div>
      {approximate && (
        <p className="badge">Approximate distances (routing service unavailable)</p>
      )}
    </div>
  );
}
