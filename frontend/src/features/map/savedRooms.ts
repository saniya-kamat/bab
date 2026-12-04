import type { SupabaseClient } from "@supabase/supabase-js";

// Row-level security limits saved_rooms to the signed-in user, but we still pass user_id on writes.

export async function fetchSavedRoomIds(client: SupabaseClient): Promise<Set<string>> {
  const { data, error } = await client.from("saved_rooms").select("room_id");
  if (error) throw error;
  return new Set((data ?? []).map((row: { room_id: string }) => row.room_id));
}

export async function saveRoom(client: SupabaseClient, userId: string, roomId: string): Promise<void> {
  const { error } = await client
    .from("saved_rooms")
    .upsert({ user_id: userId, room_id: roomId }, { onConflict: "user_id,room_id", ignoreDuplicates: true });
  if (error) throw error;
}

export async function unsaveRoom(client: SupabaseClient, userId: string, roomId: string): Promise<void> {
  const { error } = await client.from("saved_rooms").delete().eq("user_id", userId).eq("room_id", roomId);
  if (error) throw error;
}
