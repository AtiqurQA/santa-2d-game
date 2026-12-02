import { describe, expect, it } from "vitest";
import { LEVELS, buildLevel, findUnsafeEnemies, jumpReach, type LevelDef } from "../src/levels";

const theme: LevelDef["theme"] = {
  skyTop: "#ffffff",
  skyBottom: "#ffffff",
  stars: false,
  aurora: false,
  mountainTint: 0xffffff,
  treeTint: 0xffffff,
  pitColor: 0x000000,
  decor: ["tree"],
};

function testLevel(overrides: Partial<LevelDef> = {}): LevelDef {
  return {
    name: "Test Level",
    runSpeed: 230,
    song: "jingle",
    theme,
    chunks: [],
    ...overrides,
  };
}

describe("buildLevel", () => {
  it("keeps ground separated by gaps and appends the finish stretch", () => {
    const level = buildLevel(
      testLevel({
        chunks: [{ kind: "run", length: 100 }, { kind: "gap", width: 50 }, { kind: "run", length: 200 }],
      }),
    );

    expect(level.ground).toEqual([
      { x: 0, w: 100 },
      { x: 150, w: 960 },
    ]);
    expect(level.width).toBe(1110);
    expect(level.goalX).toBe(810);
  });

  it("builds explicit enemy patrols and gift positions", () => {
    const level = buildLevel(
      testLevel({
        chunks: [{ kind: "run", length: 1000 }],
        spawns: [
          { kind: "snowman", x: 300, patrol: 25 },
          { kind: "toy-soldier", x: 600 },
          { kind: "gift", x: 800, y: 120 },
        ],
      }),
    );

    expect(level.snowmen).toContainEqual({ x: 300, left: 275, right: 325 });
    expect(level.toySoldiers).toContainEqual({ x: 600, left: 530, right: 670 });
    expect(level.gifts).toContainEqual({ x: 800, y: 120 });
  });
});

describe("enemy placement safety", () => {
  it("flags an enemy whose patrol overlaps a pit", () => {
    const level = testLevel({
      chunks: [{ kind: "run", length: 100 }, { kind: "gap", width: 100 }, { kind: "run", length: 100 }],
      spawns: [{ kind: "snowman", x: 150 }],
    });

    expect(findUnsafeEnemies(level).some((problem) => problem.includes("patrols over a pit"))).toBe(true);
  });

  it("keeps the authored levels free of unsafe enemy placements", () => {
    expect(LEVELS.flatMap((level) => findUnsafeEnemies(level))).toEqual([]);
  });
});

describe("jump reach", () => {
  it("increases with run speed", () => {
    const slow = jumpReach(180);
    const fast = jumpReach(300);

    expect(fast).toBeGreaterThan(slow);
    expect(fast / slow).toBeCloseTo(300 / 180);
  });
});
