import { RoomCard } from "./RoomCard";
import type { Room } from "../types";

interface Props {
  rooms: Room[];
  buildingNames: ReadonlyMap<string, string>;
  availableIds: ReadonlySet<string>;
  loading?: boolean;
  onToggleSave: (roomId: string) => void;
}

export function SavedRoomsPanel({ rooms, buildingNames, availableIds, loading, onToggleSave }: Props) {
  return (
    <section aria-labelledby="bab-saved-heading">
      <h2 id="bab-saved-heading">Saved rooms</h2>
      {loading ? (
        <p>Loading your saved rooms…</p>
      ) : rooms.length === 0 ? (
        <p>You have not saved any rooms yet. Choose “Save room” on a room to keep it here.</p>
      ) : (
        // its own scroll box so a long list doesn't stretch the page (focusable so arrow keys can scroll it)
        <div className="bab-scroll bab-scroll--short" role="region" aria-label="Saved rooms, scrollable" tabIndex={0}>
          <ul className="bab-list">
            {rooms.map((room) => (
              <li key={room.id}>
                <RoomCard
                  room={room}
                  buildingName={buildingNames.get(room.building_id)}
                  available={availableIds.has(room.id)}
                  saved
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
