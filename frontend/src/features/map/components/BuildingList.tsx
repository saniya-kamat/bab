import type { BuildingSummary } from "../types";

interface Props {
  summaries: BuildingSummary[];
  selectedId: string | null;
  suggestedIds?: ReadonlySet<string>;
  onSelect: (buildingId: string) => void;
  onClear: () => void;
}

const EMPTY: ReadonlySet<string> = new Set();

/** The same information as the map markers, as a dropdown (the map is never the only way in). */
export function BuildingList({ summaries, selectedId, suggestedIds = EMPTY, onSelect, onClear }: Props) {
  return (
    <section aria-labelledby="bab-building-select-label">
      <h2 id="bab-building-select-label">
        <label htmlFor="bab-building-select">Buildings</label>
      </h2>
      <select
        id="bab-building-select"
        className="bab-select"
        value={selectedId ?? ""}
        onChange={(e) => (e.target.value ? onSelect(e.target.value) : onClear())}
      >
        <option value="">All buildings</option>
        {summaries.map(({ building, availableCount, savedCount, coords }) => (
          <option key={building.id} value={building.id}>
            {building.name} · {availableCount} free
            {savedCount > 0 ? ` · ${savedCount} saved` : ""}
            {suggestedIds.has(building.id) ? " · Suggested" : ""}
            {!coords ? " · not shown on map" : ""}
          </option>
        ))}
      </select>
    </section>
  );
}