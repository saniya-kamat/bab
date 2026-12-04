import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Building, Room, TimeWindow } from "../types";

/** Buildings and rooms (loaded once) plus which rooms are free in `window` (via search_rooms). */
export function useMapData(client: SupabaseClient, window: TimeWindow) {
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [availableIds, setAvailableIds] = useState<Set<string>>(new Set());
  const [loadingStatic, setLoadingStatic] = useState(true);
  const [loadingAvailability, setLoadingAvailability] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoadingStatic(true);
    Promise.all([
      client.from("buildings").select("*").order("name"),
      client.from("rooms").select("*").order("name"),
    ])
      .then(([b, r]) => {
        if (cancelled) return;
        if (b.error || r.error) throw b.error ?? r.error;
        setBuildings((b.data ?? []) as Building[]);
        setRooms((r.data ?? []) as Room[]);
      })
      .catch(() => {
        if (!cancelled) setError("Could not load buildings and rooms.");
      })
      .finally(() => {
        if (!cancelled) setLoadingStatic(false);
      });
    return () => {
      cancelled = true;
    };
  }, [client]);

  const startMs = window.start.getTime();
  const endMs = window.end.getTime();
  useEffect(() => {
    let cancelled = false;
    setLoadingAvailability(true);
    Promise.resolve(
      client.rpc("search_rooms", {
        p_start: new Date(startMs).toISOString(),
        p_end: new Date(endMs).toISOString(),
      }),
    )
      .then(({ data, error: rpcError }) => {
        if (cancelled) return;
        if (rpcError) throw rpcError;
        setAvailableIds(new Set(((data ?? []) as { id: string }[]).map((r) => r.id)));
        setError(null);
      })
      .catch(() => {
        if (!cancelled) setError("Could not check room availability.");
      })
      .finally(() => {
        if (!cancelled) setLoadingAvailability(false);
      });
    return () => {
      cancelled = true;
    };
  }, [client, startMs, endMs]);

  return { buildings, rooms, availableIds, loading: loadingStatic || loadingAvailability, error };
}
