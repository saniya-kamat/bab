import { RoomCard } from "./RoomCard";
import type { Room } from "../types";

interface Props {
  title: string;
  rooms: Room[];
  buildingNames: ReadonlyMap<string, string>;
  availableIds: ReadonlySet<string>;
  savedIds: ReadonlySet<string>;
  loading?: boolean;
  onToggleSave: (roomId: string) => void;
}

export function RoomList({ title, rooms, buildingNames, availableIds, savedIds, loading, onToggleSave }: Props) {
  const count = `${rooms.length} ${rooms.length === 1 ? "room" : "rooms"} available`;
  return (
    <section aria-labelledby="bab-room-list-heading">
      <h2 id="bab-room-list-heading">{title}</h2>
      {/* Announced politely whenever the count changes. */}
      <p role="status" aria-live="polite" className="bab-status">
        {loading ? "Loading rooms…" : count}
      </p>
      {!loading && rooms.length === 0 ? (
        <p>No rooms are available here for this time. Try another building or time window.</p>
      ) : (
        // its own scroll box so a long list doesn't stretch the page (focusable so arrow keys can scroll it)
        <div className="bab-scroll" role="region" aria-label="Available rooms, scrollable" tabIndex={0}>
          <ul className="bab-list">
            {rooms.map((room) => (
              <li key={room.id}>
                <RoomCard
                  room={room}
                  buildingName={buildingNames.get(room.building_id)}
                  available={availableIds.has(room.id)}
                  saved={savedIds.has(room.id)}
                  onToggleSave={onToggleSave}
                />
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
