import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { BuildingList } from "../components/BuildingList";
import { RoomCard } from "../components/RoomCard";
import { RoomList } from "../components/RoomList";
import { summarizeBuildings } from "../lib/availability";
import { buildings, rooms } from "../fixtures";

describe("RoomCard", () => {
  it("exposes save state with aria-pressed and a text label (not just color)", async () => {
    const onToggle = vi.fn();
    const { rerender } = render(<RoomCard room={rooms[1]} available saved={false} onToggleSave={onToggle} />);
    const btn = screen.getByRole("button", { name: "Save room: MOCK 101" });
    expect(btn).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
    await userEvent.click(btn);
    expect(onToggle).toHaveBeenCalledWith("r2");
    rerender(<RoomCard room={rooms[1]} available saved onToggleSave={onToggle} />);
expect(
  screen.getByRole("button", { name: "Unsave room: MOCK 101" }),).toHaveAttribute("aria-pressed", "true");
expect(screen.getByText("Unsave room")).toBeInTheDocument();    expect(screen.getByText("Saved")).toBeInTheDocument();
  });
  it("shows availability as text and the not-on-B@B badge", () => {
    render(<RoomCard room={rooms[2]} available={false} saved={false} onToggleSave={() => {}} />);
    expect(screen.getByText(/Busy in your window/)).toBeInTheDocument();
    expect(screen.getByText("Not yet on B@B")).toBeInTheDocument();
  });
  it("says when equipment is not listed", () => {
    render(<RoomCard room={rooms[3]} available saved={false} onToggleSave={() => {}} />);
    expect(screen.getByText(/Equipment: not listed/)).toBeInTheDocument();
  });
});

describe("RoomList", () => {
  const names = new Map(buildings.map((b) => [b.id, b.name]));
  it("announces the count in a polite live region", () => {
    render(<RoomList title="T" rooms={[rooms[0], rooms[1]]} buildingNames={names} availableIds={new Set(["r1", "r2"])} savedIds={new Set()} onToggleSave={() => {}} />);
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("2 rooms available");
    expect(status).toHaveAttribute("aria-live", "polite");
  });
  it("shows an empty state when nothing matches", () => {
    render(<RoomList title="T" rooms={[]} buildingNames={names} availableIds={new Set()} savedIds={new Set()} onToggleSave={() => {}} />);
    expect(screen.getByRole("status")).toHaveTextContent("0 rooms available");
    expect(screen.getByText(/No rooms are available here/)).toBeInTheDocument();
  });
  it("uses singular for one room", () => {
    render(<RoomList title="T" rooms={[rooms[0]]} buildingNames={names} availableIds={new Set(["r1"])} savedIds={new Set()} onToggleSave={() => {}} />);
    expect(screen.getByRole("status")).toHaveTextContent("1 room available");
  });
});

describe("BuildingList (the list alternative to the map)", () => {
  const summaries = summarizeBuildings(buildings, rooms, new Set(["r1", "r2", "r4"]), new Set(["r2"]));
  it("shows the same facts as the markers, and selects a building", async () => {
    const onSelect = vi.fn();
    render(<BuildingList summaries={summaries} selectedId={null} suggestedIds={new Set(["b2"])} onSelect={onSelect} onClear={() => {}} />);
    const dropdown = screen.getByRole("combobox", { name: "Buildings" });
    await userEvent.selectOptions(dropdown, screen.getByRole("option", { name: "Mock Hall · 2 free · 1 saved" }));
    expect(onSelect).toHaveBeenCalledWith("b1");
    expect(screen.getByRole("option", { name: "Fake Science Center · 1 free · Suggested" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "No-Coords Annex · 0 free · not shown on map" })).toBeInTheDocument();
  });
  it("shows the selected building, and clears it with All buildings", async () => {
    const onClear = vi.fn();
    render(<BuildingList summaries={summaries} selectedId="b1" onSelect={() => {}} onClear={onClear} />);
    const dropdown = screen.getByRole("combobox", { name: "Buildings" });
    expect(dropdown).toHaveValue("b1");
    await userEvent.selectOptions(dropdown, "All buildings");
    expect(onClear).toHaveBeenCalledOnce();
  });
});
