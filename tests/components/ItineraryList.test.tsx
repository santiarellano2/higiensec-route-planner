import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ItineraryList } from "@/components/ItineraryList";
import type { Stop } from "@/lib/types";

const ordered: Stop[] = [
  { id: "depot", label: "Shop", lat: 0, lon: 0, kind: "depot" },
  { id: "a", label: "Stop A", lat: 0, lon: 0, kind: "stop" },
  { id: "b", label: "Stop B", lat: 0, lon: 0, kind: "stop" },
  { id: "depot", label: "Shop", lat: 0, lon: 0, kind: "depot" },
];

describe("ItineraryList", () => {
  it("shows start and return depot rows plus each stop with its ETA", () => {
    render(<ItineraryList orderedStops={ordered} etas={["09:10", "09:25", "09:40"]} onRemove={vi.fn()} optimizing={false} />);
    expect(screen.getByText("Shop (start)")).toBeInTheDocument();
    expect(screen.getByText("Shop (return)")).toBeInTheDocument();
    expect(screen.getByText("Stop A")).toBeInTheDocument();
    expect(screen.getByText("09:25")).toBeInTheDocument();
    expect(screen.getByText("09:40")).toBeInTheDocument();
  });

  it("calls onRemove with the stop id", async () => {
    const onRemove = vi.fn();
    render(<ItineraryList orderedStops={ordered} etas={["09:10", "09:25", "09:40"]} onRemove={onRemove} optimizing={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Remove Stop A" }));
    expect(onRemove).toHaveBeenCalledWith("a");
  });

  it("does not render remove buttons for depot rows", () => {
    render(<ItineraryList orderedStops={ordered} etas={["09:10", "09:25", "09:40"]} onRemove={vi.fn()} optimizing={false} />);
    expect(screen.queryByRole("button", { name: /Remove Shop/ })).not.toBeInTheDocument();
  });

  it("shows an optimizing indicator when optimizing", () => {
    render(<ItineraryList orderedStops={ordered} etas={[]} onRemove={vi.fn()} optimizing={true} />);
    expect(screen.getByText("Optimizing…")).toBeInTheDocument();
  });
});
