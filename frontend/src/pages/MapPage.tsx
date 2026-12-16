
import { useId, useMemo, useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { BuildingList } from "../features/map/components/BuildingList";
import { CampusMap } from "../features/map/components/CampusMap";
import { RoomList } from "../features/map/components/RoomList";
import { SavedRoomsPanel } from "../features/map/components/SavedRoomsPanel";
import {
  availableRoomsIn,
  savedRoomsList,
  summarizeBuildings,
} from "../features/map/lib/availability";
import { useMapData } from "../features/map/hooks/useMapData";
import { useSavedRooms } from "../features/map/hooks/useSavedRooms";
import {
  defaultWindow,
  fromLocalInput,
  toLocalInput,
  validateWindow,
} from "../features/map/lib/timeWindow";
import type { TimeWindow } from "../features/map/types";
import "../features/map/map.css";

export interface MapPageProps {
  client: SupabaseClient;
  /** The signed-in user's id (from Person D's auth provider). */
  userId: string;
  /** Buildings of recommended rooms (recommender highlight). Optional. */
  suggestedBuildingIds?: readonly string[];
}

export function MapPage({
  client,
  userId,
  suggestedBuildingIds = [],
}: MapPageProps) {
  const initial = useMemo(() => defaultWindow(), []);
  const [startInput, setStartInput] = useState(toLocalInput(initial.start));
  const [endInput, setEndInput] = useState(toLocalInput(initial.end));
  const [appliedWindow, setAppliedWindow] = useState<TimeWindow>(initial);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const errorId = useId();

  const start = fromLocalInput(startInput);
  const end = fromLocalInput(endInput);
  const windowError = validateWindow(start, end);

  const handleApplyWindow = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (windowError || !start || !end) return;

    setAppliedWindow({ start, end });
  };

  const { buildings, rooms, availableIds, loading, error } = useMapData(
    client,
    appliedWindow,
  );
  const saved = useSavedRooms(client, userId);

  const summaries = useMemo(
    () => summarizeBuildings(buildings, rooms, availableIds, saved.savedIds),
    [buildings, rooms, availableIds, saved.savedIds],
  );

  const buildingNames = useMemo(
    () => new Map(buildings.map((b) => [b.id, b.name])),
    [buildings],
  );

  const suggestedIds = useMemo(
    () => new Set(suggestedBuildingIds),
    [suggestedBuildingIds],
  );

  const visibleRooms = useMemo(
    () => availableRoomsIn(rooms, availableIds, selectedId),
    [rooms, availableIds, selectedId],
  );

  const savedRooms = useMemo(
    () => savedRoomsList(rooms, saved.savedIds),
    [rooms, saved.savedIds],
  );

  const toggleBuilding = (id: string) => {
    setSelectedId((cur) => (cur === id ? null : id));
  };

  const selectedName = selectedId
    ? buildingNames.get(selectedId)
    : undefined;

  return (
    <main className="bab-page">
      <h1 tabIndex={-1}>Campus map</h1>

      <form className="bab-window" onSubmit={handleApplyWindow}>
        <div>
          <label htmlFor="bab-start">Available from</label>
          <input
            id="bab-start"
            type="datetime-local"
            value={startInput}
            onChange={(e) => setStartInput(e.target.value)}
            aria-describedby={windowError ? errorId : undefined}
            aria-invalid={windowError ? true : undefined}
          />
        </div>

        <div>
          <label htmlFor="bab-end">Until</label>
          <input
            id="bab-end"
            type="datetime-local"
            value={endInput}
            onChange={(e) => setEndInput(e.target.value)}
            aria-describedby={windowError ? errorId : undefined}
            aria-invalid={windowError ? true : undefined}
          />
        </div>

        <button type="submit">Apply availability</button>

        {windowError && (
          <p id={errorId} className="bab-error" role="alert">
            <span aria-hidden="true">⚠ </span>
            {windowError}
          </p>
        )}
      </form>

      {(error || saved.error) && (
        <p className="bab-error" role="alert">
          <span aria-hidden="true">⚠ </span>
          {error ?? saved.error}
        </p>
      )}

      <div className="bab-layout">
        <div className="bab-layout__map">
          <CampusMap
            summaries={summaries}
            selectedId={selectedId}
            suggestedIds={suggestedIds}
            onSelect={toggleBuilding}
            onClear={() => setSelectedId(null)}
          />
        </div>

        <div className="bab-layout__side">
          <BuildingList
            summaries={summaries}
            selectedId={selectedId}
            suggestedIds={suggestedIds}
            onSelect={toggleBuilding}
            onClear={() => setSelectedId(null)}
          />

          {/* above the room list, so you don't have to scroll past every room to find them */}
          <SavedRoomsPanel
            rooms={savedRooms}
            buildingNames={buildingNames}
            availableIds={availableIds}
            loading={saved.loading}
            onToggleSave={saved.toggle}
          />

          <RoomList
            title={
              selectedName
                ? `Available rooms in ${selectedName}`
                : "Available rooms in all buildings"
            }
            rooms={visibleRooms}
            buildingNames={buildingNames}
            availableIds={availableIds}
            savedIds={saved.savedIds}
            loading={loading}
            onToggleSave={saved.toggle}
          />
        </div>
      </div>
    </main>
  );
}
