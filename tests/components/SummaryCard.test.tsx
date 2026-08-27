import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { SummaryCard } from "@/components/SummaryCard";

describe("SummaryCard", () => {
  it("renders totals", () => {
    render(<SummaryCard totalKm={27.4} totalMin={72} stopCount={10} approximate={false} />);
    expect(screen.getByText("10")).toBeInTheDocument();
    expect(screen.getByText("27.4 km")).toBeInTheDocument();
    expect(screen.getByText("1 h 12 min")).toBeInTheDocument();
    expect(screen.queryByText(/Approximate/)).not.toBeInTheDocument();
  });

  it("shows the approximate badge when the plan used a fallback", () => {
    render(<SummaryCard totalKm={10} totalMin={30} stopCount={3} approximate={true} />);
    expect(screen.getByText(/Approximate distances/)).toBeInTheDocument();
  });
});
