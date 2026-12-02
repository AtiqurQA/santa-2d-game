import { describe, expect, it } from "vitest";
import { GROUND_TOP } from "../src/config";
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
          { kind: "power-up", powerUp: "shield", x: 900 },
        ],
      }),
    );

    expect(level.snowmen).toContainEqual({ x: 300, left: 275, right: 325 });
    expect(level.toySoldiers).toContainEqual({ x: 600, left: 530, right: 670 });
    expect(level.gifts).toContainEqual({ x: 800, y: 120 });
    expect(level.powerUps).toContainEqual({ x: 900, y: GROUND_TOP - 18, kind: "shield" });
  });

  it("places checkpoints with a safe respawn point", () => {
    const level = buildLevel(testLevel({ chunks: [{ kind: "run", length: 400, checkpoint: true }] }));

    expect(level.checkpoints).toEqual([{ x: 328, respawnX: 364 }]);
  });

  it("builds moving islands and locates the Snow King beyond the approach", () => {
    const level = buildLevel(testLevel({ chunks: [{ kind: "island", width: 240, moving: true }], boss: true }));

    expect(level.movingPlatforms).toEqual([
      { x: 50, w: 140, top: GROUND_TOP - 140, bottom: GROUND_TOP - 60 },
    ]);
    expect(level.bossX).toBe(490);
    expect(level.goalX).toBe(700);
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

  it("introduces shield, dash, and double jump in order across the levels", () => {
    const powerUps = LEVELS.map((level) =>
      level.spawns?.find((spawn) => spawn.kind === "power-up"),
    ).map((spawn) => (spawn?.kind === "power-up" ? spawn.powerUp : undefined));

    expect(powerUps).toEqual(["shield", "dash", "double-jump"]);
    expect(buildLevel(LEVELS[0]).powerUps[0].x).toBeGreaterThan(1500);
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
