import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildings, rooms } from "../fixtures";

vi.mock("mapbox-gl", () => {
  class Map { addControl() {} fitBounds() {} remove() {} }
  class Marker {
    el: HTMLElement;
    constructor(o: { element: HTMLElement }) { this.el = o.element; }
    setLngLat() { return this; }
    addTo() { document.body.appendChild(this.el); return this; }
    remove() { this.el.remove(); }
    getElement() { return this.el; }
  }
  class NavigationControl {}
  return { default: { Map, Marker, NavigationControl, accessToken: "" } };
});
vi.mock("mapbox-gl/dist/mapbox-gl.css", () => ({}));
vi.mock("../../map.css", () => ({}));
vi.stubEnv("VITE_MAPBOX_TOKEN", "tok");

import { MapPage } from "../../../pages/MapPage.tsx";

function fakeClient() {
  const saved = new Set<string>();
  const rpc = vi.fn(async () => ({ data: [rooms[0], rooms[1], rooms[3]], error: null })); // r1, r2, r4 free
  const client = {
    from: (table: string) => ({
      select: () =>
        table === "saved_rooms"
          ? Promise.resolve({ data: [...saved].map((room_id) => ({ room_id })), error: null })
          : { order: () => Promise.resolve({ data: table === "buildings" ? buildings : rooms, error: null }) },
      upsert: async (row: { room_id: string }) => (saved.add(row.room_id), { error: null }),
      delete: () => ({ eq: () => ({ eq: async (_c: string, id: string) => (saved.delete(id), { error: null }) }) }),
    }),
    rpc,
  } as unknown as SupabaseClient;
  return { client, rpc, saved };
}

describe("MapPage", () => {
  it("lists all free rooms, then filters to a building from the list and back", async () => {
    const { client } = fakeClient();
    render(<MapPage client={client} userId="u1" />);
    expect(await screen.findByText("3 rooms available")).toBeInTheDocument();
    const dropdown = screen.getByRole("combobox", { name: "Buildings" });
    await userEvent.selectOptions(dropdown, screen.getByRole("option", { name: /^Mock Hall · 2 free/ }));
    expect(await screen.findByText("2 rooms available")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Available rooms in Mock Hall" })).toBeInTheDocument();
    await userEvent.selectOptions(dropdown, "All buildings");
    expect(await screen.findByText("3 rooms available")).toBeInTheDocument();
  });

  it("saves a room: it shows up in Saved rooms and on the building's pin", async () => {
    const { client, saved } = fakeClient();
    render(<MapPage client={client} userId="u1" />);
    await userEvent.click(await screen.findByRole("button", { name: "Save room: MOCK 101" }));
    expect(saved.has("r2")).toBe(true);
    const panel = screen.getByRole("region", { name: "Saved rooms" });
    expect(within(panel).getByText("MOCK 101")).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /^Mock Hall: 2 free\..* 1 saved\./ })).toBeInTheDocument();
  });

  it("puts Saved rooms above the available rooms, so it isn't buried under a long list", async () => {
    const { client } = fakeClient();
    render(<MapPage client={client} userId="u1" />);
    await screen.findByText("3 rooms available");
    const saved = screen.getByRole("heading", { name: "Saved rooms" });
    const available = screen.getByRole("heading", { name: "Available rooms in all buildings" });
    expect(saved.compareDocumentPosition(available) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("shows a specific error for a bad time window and does not query with it", async () => {
    const { client, rpc } = fakeClient();
    render(<MapPage client={client} userId="u1" />);
    await screen.findByText("3 rooms available");
    const callsBefore = rpc.mock.calls.length;
    fireEvent.change(screen.getByLabelText("Until"), { target: { value: "2000-01-01T00:00" } });
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("End time must be after start time.");
    expect(screen.getByLabelText("Until")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Until")).toHaveAttribute("aria-describedby", alert.id);
    expect(rpc.mock.calls.length).toBe(callsBefore);
  });
});
