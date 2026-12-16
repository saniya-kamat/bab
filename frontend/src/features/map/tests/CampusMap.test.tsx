
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CampusMap } from "../components/CampusMap";
import { BuildingMarker } from "../components/BuildingMarker";
import { markerId } from "../lib/markerId";
import { summarizeBuildings } from "../lib/availability";
import { buildings, rooms } from "../fixtures";

const summaries = summarizeBuildings(
  buildings,
  rooms,
  new Set(["r1", "r2", "r4"]),
  new Set(["r2"]),
);

describe("CampusMap", () => {
  it("shows a helpful fallback when no Mapbox token is provided", () => {
    render(
      <CampusMap
        summaries={summaries}
        selectedId={null}
        onSelect={() => {}}
        onClear={() => {}}
        token=""
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent(
      /map is unavailable because no Mapbox token is set/i,
    );
    expect(screen.getByText(/use the building list instead/i)).toBeInTheDocument();
  });
});

describe("BuildingMarker", () => {
  it("shows building availability and saved-room information", () => {
    render(
      <BuildingMarker
        summary={summaries[1]}
        selected={false}
        suggested={false}
        onSelect={() => {}}
      />,
    );

    const marker = screen.getByRole("button", {
      name: "Mock Hall: 2 free. Many rooms free. 1 saved.",
    });
    
    expect(marker).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("2")).toBeInTheDocument(); // the count shown on the pin
    expect(screen.getByText(/1 saved/)).toBeInTheDocument(); // the hover label
  }); 
  
  it("selects a building when its marker is clicked", async () => {
    const onSelect = vi.fn();

    render(
      <BuildingMarker
        summary={summaries[1]}
        selected={false}
        suggested={false}
        onSelect={onSelect}
      />,
    );

    await userEvent.click(
      screen.getByRole("button", {
        name: "Mock Hall: 2 free. Many rooms free. 1 saved.",
      }),
    );

    expect(onSelect).toHaveBeenCalledWith("b1");
  });
  

  it("identifies suggested buildings with text, not just color", () => {
    render(
      <BuildingMarker
        summary={summaries[0]}
        selected
        suggested
        onSelect={() => {}}
      />,
    );

    expect(
      screen.getByRole("button", { name: /Fake Science Center.*suggested/i }),
    ).toHaveAttribute("aria-pressed", "true");

    expect(screen.getByText(/Suggested/)).toBeInTheDocument();  });

  it("generates a stable marker ID for keyboard focus", () => {
    expect(markerId("b1")).toBe("bab-marker-b1");
  });
});
