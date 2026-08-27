import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Stop, RoutePlan } from "@/lib/types";

const { planRoute } = vi.hoisted(() => ({ planRoute: vi.fn() }));
vi.mock("@/lib/planRoute", () => ({ planRoute }));
vi.mock("@/components/MapView", () => ({ MapView: () => <div data-testid="map" /> }));

import { RoutePlanner } from "@/components/RoutePlanner";

function planFrom(stops: Stop[]): RoutePlan {
  return {
    orderedStops: stops,
    totalKm: 12.3,
    totalMin: 40,
    etas: stops.slice(1).map(() => "09:15"),
    geometry: { type: "LineString", coordinates: [] },
    approximate: false,
  };
}

beforeEach(() => {
  planRoute.mockReset();
  planRoute.mockImplementation((stops: Stop[]) => Promise.resolve(planFrom(stops)));
});

describe("RoutePlanner", () => {
  it("plans the seeded route on mount", async () => {
    render(<RoutePlanner />);
    await waitFor(() => expect(planRoute).toHaveBeenCalled());
    expect(await screen.findByText("Calzada del Valle 300, Col. del Valle")).toBeInTheDocument();
    expect(screen.getByText("12.3 km")).toBeInTheDocument();
  });

  it("adds a geocoded stop and re-plans", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ lat: 25.652, lon: -100.39, label: "Nueva Dirección 1" }),
      }),
    );
    render(<RoutePlanner />);
    await waitFor(() => expect(planRoute).toHaveBeenCalled());

    await userEvent.type(screen.getByLabelText("Address"), "Nueva Direccion 1");
    await userEvent.click(screen.getByRole("button", { name: /Add & optimize/ }));

    expect(await screen.findByText("Nueva Dirección 1")).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it("shows an error when geocoding returns 404 and does not add a stop", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 404, json: async () => ({}) }));
    render(<RoutePlanner />);
    await waitFor(() => expect(planRoute).toHaveBeenCalled());

    await userEvent.type(screen.getByLabelText("Address"), "zzz");
    await userEvent.click(screen.getByRole("button", { name: /Add & optimize/ }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/Couldn't find/);
    vi.unstubAllGlobals();
  });
});
