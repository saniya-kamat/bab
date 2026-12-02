import type { BuildingSummary } from "../types";

interface Props {
  summaries: BuildingSummary[];
  selectedId: string | null;
  suggestedIds?: ReadonlySet<string>;
  onSelect: (buildingId: string) => void;
  onClear: () => void;
}

const EMPTY: ReadonlySet<string> = new Set();

/** The same information as the map markers, as a plain list (the map is never the only way in). */
export function BuildingList({ summaries, selectedId, suggestedIds = EMPTY, onSelect, onClear }: Props) {
  return (
    <section aria-labelledby="bab-building-list-heading">
      <h2 id="bab-building-list-heading">Buildings</h2>
      <button type="button" className="bab-btn" aria-pressed={selectedId === null} onClick={onClear}>
        All buildings
      </button>
      <ul className="bab-list">
        {summaries.map(({ building, availableCount, savedCount, coords }) => {
          const label =
            `${building.name}, ${availableCount} free` +
            (savedCount > 0 ? `, ${savedCount} saved` : "") +
            (suggestedIds.has(building.id) ? ", suggested" : "") +
            (!coords ? ", not shown on map" : "");
          return (
          <li key={building.id}>
            <button
              type="button"
              className="bab-btn bab-building"
              aria-label={label}
              aria-pressed={building.id === selectedId}
              onClick={() => onSelect(building.id)}
            >
              <span className="bab-building__name">{building.name}</span>
              <span> · {availableCount} free</span>
              {savedCount > 0 && <span> · {savedCount} saved</span>}
              {suggestedIds.has(building.id) && <span> · Suggested</span>}
              {!coords && <span> · not shown on map</span>}
            </button>
          </li>
          );
        })}
      </ul>
    </section>
  );
}
