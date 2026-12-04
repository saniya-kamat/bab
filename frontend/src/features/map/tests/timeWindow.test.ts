import { describe, expect, it } from "vitest";
import { defaultWindow, fromLocalInput, toLocalInput, validateWindow } from "../lib/timeWindow";

describe("time window helpers", () => {
  it("round-trips through datetime-local format", () => {
    const d = new Date(2026, 10, 24, 7, 5);
    expect(toLocalInput(d)).toBe("2026-11-24T07:05");
    expect(fromLocalInput("2026-11-24T07:05")?.getTime()).toBe(d.getTime());
  });
  it("returns null for empty or invalid input", () => {
    expect(fromLocalInput("")).toBeNull();
    expect(fromLocalInput("not a date")).toBeNull();
  });
  it("defaults to the next full hour for one hour", () => {
    const w = defaultWindow(new Date(2026, 10, 24, 9, 30, 15));
    expect(w.start).toEqual(new Date(2026, 10, 24, 10, 0, 0, 0));
    expect(w.end.getTime() - w.start.getTime()).toBe(3_600_000);
  });
  it("gives specific validation messages", () => {
    const a = new Date(2026, 10, 24, 9);
    const b = new Date(2026, 10, 24, 10);
    expect(validateWindow(a, b)).toBeNull();
    expect(validateWindow(b, a)).toBe("End time must be after start time.");
    expect(validateWindow(a, a)).toBe("End time must be after start time.");
    expect(validateWindow(null, b)).toBe("Enter a start date and time.");
    expect(validateWindow(a, null)).toBe("Enter an end date and time.");
  });
});
