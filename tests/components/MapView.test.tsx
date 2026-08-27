import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";

const mapInstance = {
  on: vi.fn(),
  once: vi.fn(),
  remove: vi.fn(),
  addSource: vi.fn(),
  addLayer: vi.fn(),
  getSource: vi.fn().mockReturnValue(undefined),
  isStyleLoaded: vi.fn().mockReturnValue(true),
  fitBounds: vi.fn(),
};

const markerInstance = {
  setLngLat: vi.fn().mockReturnThis(),
  addTo: vi.fn().mockReturnThis(),
  remove: vi.fn(),
};

const boundsInstance = { extend: vi.fn().mockReturnThis() };

vi.mock("maplibre-gl", () => ({
  default: {
    Map: vi.fn(() => mapInstance),
    Marker: vi.fn(() => markerInstance),
    LngLatBounds: vi.fn(() => boundsInstance),
  },
}));

import maplibregl from "maplibre-gl";
import { MapView } from "@/components/MapView";
import type { Stop } from "@/lib/types";

const ordered: Stop[] = [
  { id: "depot", label: "Shop", lat: 25.656, lon: -100.401, kind: "depot" },
  { id: "a", label: "A", lat: 25.649, lon: -100.383, kind: "stop" },
  { id: "depot", label: "Shop", lat: 25.656, lon: -100.401, kind: "depot" },
];

describe("MapView", () => {
  it("creates a MapLibre map and a marker per ordered stop", () => {
    const { container } = render(
      <MapView orderedStops={ordered} geometry={{ type: "LineString", coordinates: [] }} />,
    );
    expect(container.querySelector(".map")).toBeInTheDocument();
    expect((maplibregl.Map as unknown as ReturnType<typeof vi.fn>)).toHaveBeenCalledTimes(1);
    expect((maplibregl.Marker as unknown as ReturnType<typeof vi.fn>)).toHaveBeenCalledTimes(3);
  });
});
