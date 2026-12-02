import type { TimeWindow } from "../types";

const pad = (n: number): string => String(n).padStart(2, "0");

/** Date -> value for <input type="datetime-local"> (local time, no seconds). */
export function toLocalInput(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** <input type="datetime-local"> value -> Date, or null if empty/invalid. */
export function fromLocalInput(value: string): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Default window: the next full hour, for one hour. */
export function defaultWindow(now: Date = new Date()): TimeWindow {
  const start = new Date(now);
  start.setMinutes(0, 0, 0);
  start.setHours(start.getHours() + 1);
  return { start, end: new Date(start.getTime() + 60 * 60 * 1000) };
}

/** Returns a specific, human-readable error, or null when the window is valid. */
export function validateWindow(start: Date | null, end: Date | null): string | null {
  if (!start) return "Enter a start date and time.";
  if (!end) return "Enter an end date and time.";
  if (end <= start) return "End time must be after start time.";
  return null;
}
