"use client";

import { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import type { Stop, RoutePlan } from "@/lib/types";

const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
const DEFAULT_CENTER: [number, number] = [-100.402, 25.656];

export function MapView({
  orderedStops,
  geometry,
}: {
  orderedStops: Stop[];
  geometry: RoutePlan["geometry"] | null;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    mapRef.current = new maplibregl.Map({
      container: containerRef.current,
      style: STYLE_URL,
      center: DEFAULT_CENTER,
      zoom: 12,
    });
    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const apply = () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];

      const data = geometry ?? { type: "LineString" as const, coordinates: [] };
      const source = map.getSource("route") as maplibregl.GeoJSONSource | undefined;
      if (source) {
        source.setData(data as GeoJSON.Geometry);
      } else {
        map.addSource("route", { type: "geojson", data: data as GeoJSON.Geometry });
        map.addLayer({
          id: "route",
          type: "line",
          source: "route",
          paint: { "line-color": "#2563eb", "line-width": 4 },
        });
      }

      orderedStops.forEach((stop, i) => {
        const isDepot = stop.kind === "depot";
        const el = document.createElement("div");
        el.className = isDepot ? "marker marker-depot" : "marker";
        el.textContent = isDepot ? "◆" : String(i);
        const marker = new maplibregl.Marker({ element: el })
          .setLngLat([stop.lon, stop.lat])
          .addTo(map);
        markersRef.current.push(marker);
      });

      if (orderedStops.length > 0) {
        const bounds = new maplibregl.LngLatBounds();
        orderedStops.forEach((s) => bounds.extend([s.lon, s.lat]));
        map.fitBounds(bounds, { padding: 60, maxZoom: 14, duration: 400 });
      }
    };

    if (map.isStyleLoaded()) apply();
    else map.once("load", apply);
  }, [orderedStops, geometry]);

  return <div ref={containerRef} className="map" />;
}
