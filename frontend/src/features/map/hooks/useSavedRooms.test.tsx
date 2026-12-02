import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useSavedRooms } from "./useSavedRooms";

/** In-memory stand-in for the saved_rooms table. */
function fakeClient(initial: string[], opts: { failWrites?: boolean } = {}) {
  const rows = new Set(initial);
  const calls: string[] = [];
  const client = {
    from: () => ({
      select: async () => ({ data: [...rows].map((room_id) => ({ room_id })), error: null }),
      upsert: async (row: { room_id: string }) => {
        calls.push(`save:${row.room_id}`);
        if (opts.failWrites) return { error: new Error("nope") };
        rows.add(row.room_id);
        return { error: null };
      },
      delete: () => ({
        eq: () => ({
          eq: async (_col: string, roomId: string) => {
            calls.push(`unsave:${roomId}`);
            if (opts.failWrites) return { error: new Error("nope") };
            rows.delete(roomId);
            return { error: null };
          },
        }),
      }),
    }),
  } as unknown as SupabaseClient;
  return { client, rows, calls };
}

describe("useSavedRooms", () => {
  it("loads saved ids on mount (so pins persist after reload)", async () => {
    const { client } = fakeClient(["r1", "r2"]);
    const { result } = renderHook(() => useSavedRooms(client, "u1"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect([...result.current.savedIds].sort()).toEqual(["r1", "r2"]);
  });

  it("saves and unsaves, writing to the database", async () => {
    const { client, rows, calls } = fakeClient([]);
    const { result } = renderHook(() => useSavedRooms(client, "u1"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(() => result.current.toggle("r9"));
    expect(result.current.savedIds.has("r9")).toBe(true);
    expect(rows.has("r9")).toBe(true);
    await act(() => result.current.toggle("r9"));
    expect(result.current.savedIds.has("r9")).toBe(false);
    expect(rows.has("r9")).toBe(false);
    expect(calls).toEqual(["save:r9", "unsave:r9"]);
  });

  it("rolls back and reports a specific error when the write fails", async () => {
    const { client } = fakeClient([], { failWrites: true });
    const { result } = renderHook(() => useSavedRooms(client, "u1"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(() => result.current.toggle("r9"));
    expect(result.current.savedIds.has("r9")).toBe(false);
    expect(result.current.error).toMatch(/could not update/i);
  });
});
