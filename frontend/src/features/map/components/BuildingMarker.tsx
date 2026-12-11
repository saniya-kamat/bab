import { LEVEL_TEXT, availabilityLevel } from "../lib/availabilityLevel";
import type { BuildingSummary } from "../types";

export const markerId = (buildingId: string) => `bab-marker-${buildingId}`;

interface Props {
  summary: BuildingSummary;
  selected: boolean;
  suggested: boolean;
  onSelect: (buildingId: string) => void;
}

/** A real <button>, so it is focusable and works with Enter and Space. */
export function BuildingMarker({ summary, selected, suggested, onSelect }: Props) {
  const { building, availableCount, totalCount, savedCount } = summary;
  const level = availabilityLevel(availableCount, totalCount);
  const label =
    `${building.name}: ${availableCount} free. ${LEVEL_TEXT[level]}.` +
    (savedCount > 0 ? ` ${savedCount} saved.` : "") +
    (suggested ? " Suggested." : "");

  return (
    <button
      id={markerId(building.id)}
      type="button"
      className={`bab-pin bab-level--${level}${selected ? " bab-pin--selected" : ""}`}
      aria-label={label}
      aria-pressed={selected}
      onClick={() => onSelect(building.id)}
    >
      <span className="bab-pin__count" aria-hidden="true">{availableCount}</span>
      {suggested && <span className="bab-pin__star" aria-hidden="true">★</span>}
      <span className="bab-pin__name" aria-hidden="true">
        {building.name}
        {savedCount > 0 ? ` · ${savedCount} saved` : ""}
        {suggested ? " · Suggested" : ""}
      </span>
    </button>
  );
}