import { useId } from "react";
import {
  EMPTY_FILTERS,
  availabilityError,
  buildingOptions,
  equipmentOptions,
  resultSummary,
  type BrowseRoom,
  type RoomFilters as Filters,
} from "../lib/filterRooms";

interface Props {
  rooms: BrowseRoom[]; // ALL rooms, used to build the option lists and the total
  matchCount: number; // number of rooms after filtering
  value: Filters;
  onChange: (next: Filters) => void;
}

/** Controlled filter panel. The parent owns the state and calls filterRooms(rooms, value). */
export function RoomFilters({ rooms, matchCount, value, onChange }: Props) {
  const id = useId();
  const set = (patch: Partial<Filters>) => onChange({ ...value, ...patch });
  const timeError = availabilityError(value)
  const toggleEquipment = (e: string) =>
    set({ equipment: value.equipment.includes(e) ? value.equipment.filter((x) => x !== e) : [...value.equipment, e] });

  return (
    <form role="search" aria-label="Filter rooms" onSubmit={(e) => e.preventDefault()}>
      <label htmlFor={`${id}-q`}>Search rooms</label>
      <input
        id={`${id}-q`}
        type="search"
        value={value.query}
        onChange={(e) => set({ query: e.target.value })}
        placeholder="Building or room name"
      />

      <label htmlFor={`${id}-cap`}>Minimum capacity</label>
      <input
        id={`${id}-cap`}
        type="number"
        min={1}
        inputMode="numeric"
        value={value.minCapacity ?? ""}
        onChange={(e) => set({ minCapacity: e.target.value === "" ? null : Math.max(1, Number(e.target.value)) })}
      />

      <label htmlFor={`${id}-bld`}>Building</label>
      <select id={`${id}-bld`} value={value.building ?? ""} onChange={(e) => set({ building: e.target.value || null })}>
        <option value="">All buildings</option>
        {buildingOptions(rooms).map((b) => (
          <option key={b} value={b}>{b}</option>
        ))}
      </select>

      <fieldset aria-describedby={timeError ? `${id}-time-err` : undefined}>
        <legend>Available during (optional)</legend>
        <label htmlFor={`${id}-from`}>From</label>
        <input
          id={`${id}-from`}
          type="datetime-local"
          value={value.availableFrom}
          aria-invalid={timeError ? true : undefined}
          onChange={(e) => set({ availableFrom: e.target.value })}
        />
        <label htmlFor={`${id}-to`}>To</label>
        <input
          id={`${id}-to`}
          type="datetime-local"
          value={value.availableTo}
          aria-invalid={timeError ? true : undefined}
          onChange={(e) => set({ availableTo: e.target.value })}
        />
        {timeError && <p id={`${id}-time-err`}>{timeError}</p>}
      </fieldset>

      <fieldset>
        <legend>Equipment (room must have all)</legend>
        {equipmentOptions(rooms).map((e) => (
          <label key={e}>
            <input type="checkbox" checked={value.equipment.includes(e)} onChange={() => toggleEquipment(e)} /> {e.replace(/_/g, " ")}
          </label>
        ))}
      </fieldset>

      <label>
        <input type="checkbox" checked={value.accessibleOnly} onChange={(e) => set({ accessibleOnly: e.target.checked })} /> Accessible rooms only
      </label>
      <label>
        <input type="checkbox" checked={value.bookableOnBabOnly} onChange={(e) => set({ bookableOnBabOnly: e.target.checked })} /> Bookable on B@B only
      </label>

      <button type="button" onClick={() => onChange(EMPTY_FILTERS)}>Clear filters</button>

      {/* Screen readers announce this whenever the count changes; it is also visible to everyone. */}
      <p role="status" aria-live="polite" aria-atomic="true">
        {resultSummary(matchCount, rooms.length)}
      </p>
    </form>
  );
}
