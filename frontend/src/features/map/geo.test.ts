import { describe, expect, it } from "vitest";
import { distanceMeters, proximityBetween, proximityScore } from "./lib/geo";

const a = { lat: 41.8268, lng: -71.4025 };

describe("distanceMeters (haversine)", () => {
  it("is 0 for the same point", () => {
    expect(distanceMeters(a, a)).toBe(0);
  });
  it("is symmetric", () => {
    const b = { lat: 41.83, lng: -71.4 };
    expect(distanceMeters(a, b)).toBeCloseTo(distanceMeters(b, a), 6);
  });
  it("matches ~111.2 km per degree of latitude", () => {
    const d = distanceMeters({ lat: 0, lng: 0 }, { lat: 1, lng: 0 });
    expect(d).toBeGreaterThan(111_000);
    expect(d).toBeLessThan(111_400);
  });
  it("shrinks east-west distance with latitude", () => {
    const equator = distanceMeters({ lat: 0, lng: 0 }, { lat: 0, lng: 1 });
    const providence = distanceMeters({ lat: 41.8, lng: 0 }, { lat: 41.8, lng: 1 });
    expect(providence).toBeLessThan(equator * 0.8);
  });
  it("gives a plausible campus-scale distance", () => {
    // 0.003 degrees of latitude is about 333 m
    const d = distanceMeters(a, { lat: a.lat + 0.003, lng: a.lng });
    expect(d).toBeGreaterThan(330);
    expect(d).toBeLessThan(337);
  });
});

describe("proximityScore", () => {
  it("is 1 for distance 0 (same building)", () => {
    expect(proximityScore(0)).toBe(1);
  });
  it("is exp(-1) at 300 m and decreases with distance", () => {
    expect(proximityScore(300)).toBeCloseTo(Math.exp(-1), 10);
    expect(proximityScore(100)).toBeGreaterThan(proximityScore(500));
  });
  it("stays between 0 and 1", () => {
    for (const d of [0, 1, 50, 300, 5000, 1e6]) {
      expect(proximityScore(d)).toBeGreaterThanOrEqual(0);
      expect(proximityScore(d)).toBeLessThanOrEqual(1);
    }
  });
  it("proximityBetween combines both and is 1 for identical points", () => {
    expect(proximityBetween(a, a)).toBe(1);
    expect(proximityBetween(a, { lat: a.lat + 0.003, lng: a.lng })).toBeLessThan(1);
  });
});
