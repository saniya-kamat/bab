import type { BuildingSummary } from "../types";

export const markerId = (buildingId: string): string => `bab-marker-${buildingId}`;

interface Props {
  summary: BuildingSummary;
  selected: boolean;
  suggested: boolean;
  onSelect: (buildingId: string) => void;
}

/** A real <button>, so it is focusable and works with Enter and Space. */
export function BuildingMarker({ summary, selected, suggested, onSelect }: Props) {
  const { building, availableCount, savedCount } = summary;
  const label =
    `${building.name}, ${availableCount} free` +
    (savedCount > 0 ? `, ${savedCount} saved` : "") +
    (suggested ? ", suggested" : "");
  const classes = ["bab-marker", selected && "bab-marker--selected", suggested && "bab-marker--suggested"]
    .filter(Boolean)
    .join(" ");
  return (
    <button
      type="button"
      id={markerId(building.id)}
      className={classes}
      aria-pressed={selected}
      aria-label={label}
      onClick={() => onSelect(building.id)}
    >
      <span className="bab-marker__name">{building.name}</span>
      <span className="bab-marker__count">{availableCount} free</span>
      {savedCount > 0 && (
        <span className="bab-marker__tag">
          <span aria-hidden="true">★ </span>
          {savedCount} saved
        </span>
      )}
      {suggested && <span className="bab-marker__tag">Suggested</span>}
    </button>
  );
}
