"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DEPOT, SEED_STOPS } from "@/lib/seedData";
import { planRoute } from "@/lib/planRoute";
import type { Stop, RoutePlan } from "@/lib/types";
import { AddressForm } from "./AddressForm";
import { ItineraryList } from "./ItineraryList";
import { SummaryCard } from "./SummaryCard";
import { MapView } from "./MapView";

function initialStops(): Stop[] {
  return [DEPOT, ...SEED_STOPS];
}

export function RoutePlanner() {
  const [stops, setStops] = useState<Stop[]>(initialStops);
  const [plan, setPlan] = useState<RoutePlan | null>(null);
  const [optimizing, setOptimizing] = useState(true);
  const requestId = useRef(0);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    const id = ++requestId.current;
    setOptimizing(true);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      planRoute(stops)
        .then((result) => {
          if (id === requestId.current) setPlan(result);
        })
        .catch(() => {
          // planRoute has internal fallbacks and does not reject; ignore.
        })
        .finally(() => {
          if (id === requestId.current) setOptimizing(false);
        });
    }, 300);
    return () => clearTimeout(debounceRef.current);
  }, [stops]);

  const addAddress = useCallback(
    async (query: string): Promise<string | null> => {
      let res: Response;
      try {
        res = await fetch(`/api/geocode?q=${encodeURIComponent(query)}`);
      } catch {
        return "Address lookup is unavailable right now.";
      }
      if (res.status === 404) return "Couldn't find that address — try adding the colonia.";
      if (!res.ok) return "Address lookup is unavailable right now.";

      const hit = (await res.json()) as { lat: number; lon: number; label?: string };
      const label = hit.label ?? query;
      if (stops.some((s) => s.label.toLowerCase() === label.toLowerCase())) {
        return "That address is already on the route.";
      }
      setStops((prev) => [
        ...prev,
        { id: crypto.randomUUID(), label, lat: hit.lat, lon: hit.lon, kind: "stop" },
      ]);
      return null;
    },
    [stops],
  );

  const removeStop = useCallback((id: string) => {
    setStops((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const reset = useCallback(() => setStops(initialStops()), []);

  const orderedStops = plan?.orderedStops ?? stops;
  const stopCount = stops.filter((s) => s.kind === "stop").length;

  return (
    <div className="planner">
      <header className="planner-header">
        <h1>Higiensec · Route Planner</h1>
        <button onClick={reset}>Reset demo</button>
      </header>
      <div className="planner-body">
        <aside className="panel">
          <AddressForm onAdd={addAddress} disabled={optimizing} />
          <ItineraryList
            orderedStops={orderedStops}
            etas={plan?.etas ?? []}
            onRemove={removeStop}
            optimizing={optimizing}
          />
          {plan && (
            <SummaryCard
              totalKm={plan.totalKm}
              totalMin={plan.totalMin}
              stopCount={stopCount}
              approximate={plan.approximate}
            />
          )}
        </aside>
        <main className="map-wrap">
          <MapView orderedStops={orderedStops} geometry={plan?.geometry ?? null} />
        </main>
      </div>
    </div>
  );
}
