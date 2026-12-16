import { useCallback, useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchSavedRoomIds, saveRoom, unsaveRoom } from "../savedRooms";

/** Saved room ids for the signed-in user, with optimistic toggle that rolls back on failure. */
export function useSavedRooms(client: SupabaseClient, userId: string) {
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  // whose saved rooms are loaded; still loading if it is not the current user
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const savedRef = useRef(savedIds);

  const commit = useCallback((next: Set<string>) => {
    savedRef.current = next;
    setSavedIds(next);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchSavedRoomIds(client)
      .then((ids) => {
        if (cancelled) return;
        commit(ids);
        setError(null);
      })
      .catch(() => {
        if (!cancelled) setError("Could not load your saved rooms.");
      })
      .finally(() => {
        if (!cancelled) setLoadedFor(userId);
      });
    return () => {
      cancelled = true;
    };
  }, [client, userId, commit]);

  const toggle = useCallback(
    async (roomId: string) => {
      const wasSaved = savedRef.current.has(roomId);
      const flip = (set: Set<string>, add: boolean) => {
        const next = new Set(set);
        if (add) next.add(roomId);
        else next.delete(roomId);
        return next;
      };
      commit(flip(savedRef.current, !wasSaved)); // optimistic
      try {
        if (wasSaved) await unsaveRoom(client, userId, roomId);
        else await saveRoom(client, userId, roomId);
        setError(null);
      } catch {
        commit(flip(savedRef.current, wasSaved)); // roll back
        setError("Could not update your saved rooms. Please try again.");
      }
    },
    [client, userId, commit],
  );

  return { savedIds, loading: loadedFor !== userId, error, toggle };
}
