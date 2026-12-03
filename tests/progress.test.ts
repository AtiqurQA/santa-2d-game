import { describe, expect, it } from "vitest";
import { LEVELS } from "../src/levels";
import { POINTS, starsFor, summarizeRun } from "../src/progress";

describe("starsFor", () => {
  it("awards stars at the documented gift thresholds", () => {
    expect(starsFor(0, 0)).toBe(0);
    expect(starsFor(7, 20)).toBe(0);
    expect(starsFor(8, 20)).toBe(1);
    expect(starsFor(14, 20)).toBe(1);
    expect(starsFor(15, 20)).toBe(2);
    expect(starsFor(19, 20)).toBe(2);
    expect(starsFor(20, 20)).toBe(3);
  });
});

describe("summarizeRun", () => {
  it("leaves unfinished levels empty and excludes completion bonuses", () => {
    const summary = summarizeRun([2], 3, false);

    expect(summary.levels.map((level) => level.gifts)).toEqual([2, ...LEVELS.slice(1).map(() => null)]);
    expect(summary.gifts).toBe(2);
    expect(summary.livesLeft).toBe(0);
    expect(summary.score).toBe(2 * POINTS.gift + summary.stars * POINTS.star);
    expect(summary.breakdown.map(({ label }) => label)).not.toContain("Christmas saved bonus");
  });

  it("adds remaining-life and completion bonuses only for a completed run", () => {
    const summary = summarizeRun([0, 0, 0], 2, true);

    expect(summary.livesLeft).toBe(2);
    expect(summary.score).toBe(2 * POINTS.lifeLeft + POINTS.finish);
    expect(summary.breakdown.map(({ points }) => points)).toEqual([0, 0, 2000, 2000]);
  });
});
