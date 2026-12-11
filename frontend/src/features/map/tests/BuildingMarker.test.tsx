import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BuildingMarker } from "../components/BuildingMarker";
import type { BuildingSummary } from "../types";

const summary = (availableCount: number, totalCount: number): BuildingSummary => ({
  building: { id: "b1", name: "Hartwell Hall", lat: 1, lng: 1, campus_area: null },
  availableCount,
  totalCount,
  savedCount: 0,
  coords: { lat: 1, lng: 1 },
});

describe("BuildingMarker", () => {
  it("states availability in words, not only color", () => {
    render(<BuildingMarker summary={summary(3, 10)} selected={false} suggested={false} onSelect={() => {}} />);
    const btn = screen.getByRole("button", { name: "Hartwell Hall: 3 free. Many rooms free." });
    expect(btn).toHaveClass("bab-level--good");
  });

  it("uses red and yellow levels", () => {
    const { rerender } = render(<BuildingMarker summary={summary(0, 10)} selected={false} suggested={false} onSelect={() => {}} />);
    expect(screen.getByRole("button")).toHaveClass("bab-level--none");
    rerender(<BuildingMarker summary={summary(2, 10)} selected={false} suggested={false} onSelect={() => {}} />);
    expect(screen.getByRole("button")).toHaveClass("bab-level--limited");
  });

  it("reports selection and calls onSelect", () => {
    const onSelect = vi.fn();
    render(<BuildingMarker summary={summary(3, 10)} selected suggested onSelect={onSelect} />);
    const btn = screen.getByRole("button", { name: /Suggested/ });
    expect(btn).toHaveAttribute("aria-pressed", "true");
    btn.click();
    expect(onSelect).toHaveBeenCalledWith("b1");
  });
});