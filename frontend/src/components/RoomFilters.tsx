import { useId } from "react";
import { Disclosure } from "./Disclosure";
import { EquipmentPicker } from "./EquipmentPicker";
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

const label = (s: string) => s.replace(/_/g, " ");

/** controllable filter panel
 * specify the state and call filterRooms(rooms, value)
 **/
export function RoomFilters({ rooms, matchCount, value, onChange }: Props) {
  const id = useId();
  const set = (patch: Partial<Filters>) => onChange({ ...value, ...patch });
  const timeError = availabilityError(value);
  const equipment = equipmentOptions(rooms);
  const toggleEquipment = (e: string) =>
    set({ equipment: value.equipment.includes(e) ? value.equipment.filter((x) => x !== e) : [...value.equipment, e] });

  // show some text next to each collapsed sections so we can always read active filters
  const equipmentStatus =
    value.equipment.length === 0
      ? "none selected"
      : value.equipment.length <= 3
        ? value.equipment.map(label).join(", ")
        : `${value.equipment.length} selected`;
  const timeStatus = timeError ? "needs attention" : value.availableFrom && value.availableTo ? "dates set" : "not set";
  const optionsOn = Number(value.accessibleOnly) + Number(value.bookableOnBabOnly);
  const optionsStatus = optionsOn === 0 ? "none on" : `${optionsOn} on`;

  return (
    <form role="search" aria-label="Filter rooms" onSubmit={(e) => e.preventDefault()}>
      <div className="panel">
        <h2>Filters</h2>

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
      </div>

      <Disclosure title="Equipment" status={equipmentStatus}>
        <p className="hint">A room must have all of the equipment you select.</p>
        <EquipmentPicker
          options={equipment}
          selected={value.equipment}
          onChange={(next) => set({ equipment: next })}
        />
        <Disclosure title="Choose from the full list" level={4} status={`${equipment.length} options`}>
          {equipment.map((e) => (
            <label key={e}>
              <input type="checkbox" checked={value.equipment.includes(e)} onChange={() => toggleEquipment(e)} /> {label(e)}
            </label>
          ))}
        </Disclosure>
      </Disclosure>

      <Disclosure title="Available during" status={timeStatus}>
        <p className="hint">Optional. Enter both a start and an end time.</p>
        <label htmlFor={`${id}-from`}>From</label>
        <input
          id={`${id}-from`}
          type="datetime-local"
          value={value.availableFrom}
          aria-invalid={timeError ? true : undefined}
          aria-describedby={timeError ? `${id}-time-err` : undefined}
          onChange={(e) => set({ availableFrom: e.target.value })}
        />
        <label htmlFor={`${id}-to`}>To</label>
        <input
          id={`${id}-to`}
          type="datetime-local"
          value={value.availableTo}
          aria-invalid={timeError ? true : undefined}
          aria-describedby={timeError ? `${id}-time-err` : undefined}
          onChange={(e) => set({ availableTo: e.target.value })}
        />
      </Disclosure>
      {/* keep the error outside the collapsible panel on purpose so we can see errors even if the section is closed. */}
      {timeError && (
        <p id={`${id}-time-err`} role="status" className="error">
          <strong>Error:</strong> {timeError}
        </p>
      )}

      <Disclosure title="More options" status={optionsStatus}>
        <label>
          <input type="checkbox" checked={value.accessibleOnly} onChange={(e) => set({ accessibleOnly: e.target.checked })} /> Accessible rooms only
        </label>
        <label>
          <input type="checkbox" checked={value.bookableOnBabOnly} onChange={(e) => set({ bookableOnBabOnly: e.target.checked })} /> Bookable on B@B only
        </label>
      </Disclosure>

      <div className="panel summary">
        <p role="status" aria-live="polite" aria-atomic="true">
          {resultSummary(matchCount, rooms.length)}
        </p>
        <button type="button" className="secondary" onClick={() => onChange(EMPTY_FILTERS)}>Clear filters</button>
      </div>
    </form>
  );
}
