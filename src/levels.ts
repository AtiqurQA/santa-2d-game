import { GRAVITY, GROUND_TOP, JUMP_SPEED } from "./config";
import type { SongId } from "./audio";
import type { PowerUpKind } from "./powerUps";

export interface Theme {
  skyTop: string;
  skyBottom: string;
  stars: boolean;
  aurora: boolean;
  mountainTint: number;
  treeTint: number;
  pitColor: number;
  /** Texture keys placed along the flat stretches, cycled in order. */
  decor: string[];
  /**
   * Optional painterly backdrop image in /public, as a relative path with no leading
   * "/" (e.g. "backdrops/l1-painterly.png") so it also loads on GitHub Pages. When set,
   * createBackdrop() loads this image and uses it INSTEAD of the procedural
   * sky + mountains + treeline parallax layers.
   */
  painterlyBackdrop?: string;
}

/**
 * Levels are built from chunks so every jump stays within the elf's reach.
 * At the default run speeds a full jump clears about 210–285px.
 */
export type Chunk =
  | {
      kind: "run";
      length: number;
      gifts?: number;
      snowmen?: number;
      throwers?: number;
      checkpoint?: boolean;
    }
  | { kind: "gap"; width: number }
  | { kind: "spikes"; count: number }
  | { kind: "steps" }
  | { kind: "island"; width: number; moving?: boolean }
  | { kind: "high"; length: number; gifts: number };

export type SpawnKind = "snowman" | "toy-soldier" | "gift" | "power-up";

/** An enemy or collectible placed at an exact point, independent of the chunk layout. */
export type Spawn =
  | { kind: "gift"; x: number; y?: number }
  | { kind: "snowman" | "toy-soldier"; x: number; patrol?: number }
  | { kind: "power-up"; x: number; y?: number; powerUp: PowerUpKind };

export interface LevelDef {
  name: string;
  runSpeed: number;
  song: SongId;
  theme: Theme;
  chunks: Chunk[];
  boss?: boolean;
  spawns?: Spawn[];
}

export interface Rect {
  x: number;
  y: number;
  w: number;
}

export interface BuiltLevel {
  width: number;
  goalX: number;
  bossX?: number;
  ground: { x: number; w: number }[];
  platforms: Rect[];
  spikes: number[];
  gifts: { x: number; y: number }[];
  powerUps: { x: number; y: number; kind: PowerUpKind }[];
  snowmen: { x: number; left: number; right: number }[];
  toySoldiers: { x: number; left: number; right: number }[];
  throwers: { x: number }[];
  checkpoints: { x: number; respawnX: number }[];
  movingPlatforms: { x: number; w: number; top: number; bottom: number }[];
  decor: { x: number; key: string }[];
}

const SPIKE_WIDTH = 32;
const SPIKE_PADDING = 160;
const GIFT_GROUND_Y = GROUND_TOP - 22;
const POWER_UP_GROUND_Y = GROUND_TOP - 18;
const GIFT_AIR_Y = GROUND_TOP - 115;
const GIFT_PEAK_Y = GROUND_TOP - 150;
const SPAWN_PATROL_RANGE = 70;
/** Clear ground needed after a pit before an enemy, so a jump doesn't land on it. */
const LANDING_ROOM = 140;
/** Clear ground needed between an enemy and the next pit, beyond one full jump. */
const TAKEOFF_ROOM = 20;
/** Roughly half an enemy's width, added to the margins above. */
const ENEMY_HALF_WIDTH = 16;
/** Smallest patrol, so a boxed-in enemy waddles instead of jittering. */
const MIN_PATROL = 12;
/** How far a moving platform travels above and below its resting height. */
const MOVING_PLATFORM_TRAVEL = 80;

export const LEVELS: LevelDef[] = [
  {
    name: "Christmas Village",
    runSpeed: 230,
    song: "jingle",
    theme: {
      skyTop: "#7cc3e8",
      skyBottom: "#e2f4fb",
      stars: false,
      aurora: false,
      mountainTint: 0xcfe6f2,
      treeTint: 0x9ec8b6,
      pitColor: 0x2d4f66,
      decor: ["house", "tree", "lamp", "house", "snowman", "tree"],
      painterlyBackdrop: "backdrops/l1-painterly.png",
    },
    chunks: [
      { kind: "run", length: 600, gifts: 3 },
      { kind: "gap", width: 110 },
      { kind: "run", length: 400, gifts: 2, snowmen: 2 },
      { kind: "high", length: 360, gifts: 3 },
      { kind: "gap", width: 130 },
      { kind: "run", length: 240 },
      { kind: "steps" },
      { kind: "run", length: 300, gifts: 2 },
      { kind: "spikes", count: 1 },
      { kind: "run", length: 400, gifts: 3 },
      { kind: "gap", width: 140 },
      { kind: "run", length: 300 },
      { kind: "island", width: 380, moving: true },
      { kind: "run", length: 400, gifts: 3 },
      { kind: "spikes", count: 2 },
      // Checkpoints removed from L1 and L2 per playtest feedback — respawn at the
      // level's start instead of mid-level, so the mental model matches "sleigh =
      // level boundary". Levels 3–5 keep a mid-level checkpoint because they're the hardest.
      { kind: "run", length: 300, gifts: 2, snowmen: 1 },
    ],
    spawns: [
      { kind: "power-up", powerUp: "shield", x: 2250, y: GROUND_TOP - 198 },
      { kind: "gift", x: 1650 },
      { kind: "snowman", x: 2000 },
      { kind: "snowman", x: 2600, patrol: 45 },
    ],
  },
  {
    name: "Frosty Forest",
    runSpeed: 260,
    song: "deck",
    theme: {
      skyTop: "#6f9fd4",
      skyBottom: "#f6d2c3",
      stars: false,
      aurora: false,
      mountainTint: 0xb9c6e0,
      // Darkened from 0x5f8f7a for better contrast with the elf tunic (a11y #6, WCAG 1.4.11).
      treeTint: 0x3d6e59,
      pitColor: 0x23384f,
      decor: ["tree", "tree-big", "tree", "snowman", "tree-big"],
      painterlyBackdrop: "backdrops/l2-painterly.png",
    },
    chunks: [
      { kind: "run", length: 500, gifts: 2 },
      { kind: "gap", width: 150 },
      { kind: "run", length: 300, gifts: 2, snowmen: 1 },
      { kind: "spikes", count: 2 },
      { kind: "run", length: 260 },
      { kind: "gap", width: 160 },
      { kind: "high", length: 400, gifts: 4 },
      { kind: "steps" },
      { kind: "gap", width: 150 },
      { kind: "run", length: 300, gifts: 2 },
      { kind: "island", width: 420, moving: true },
      { kind: "run", length: 260 },
      { kind: "spikes", count: 3 },
      { kind: "run", length: 300, gifts: 3 },
      { kind: "gap", width: 170 },
      { kind: "run", length: 260 },
      { kind: "island", width: 440, moving: true },
      { kind: "run", length: 260 },
      { kind: "spikes", count: 2 },
      { kind: "run", length: 400, gifts: 3, snowmen: 1 },
      { kind: "gap", width: 160 },
      // Checkpoint removed — see note on L1. Respawning at L2 start keeps the
      // "where do I come back to?" mental model simple.
      { kind: "run", length: 300, throwers: 1 },
    ],
    spawns: [
      { kind: "power-up", powerUp: "dash", x: 1715, y: GROUND_TOP - 190 },
      { kind: "gift", x: 1400 },
      { kind: "snowman", x: 2350 },
      { kind: "toy-soldier", x: 1990 },
    ],
  },
  {
    name: "North Pole at Night",
    runSpeed: 290,
    song: "wish",
    theme: {
      skyTop: "#081230",
      skyBottom: "#2e4479",
      stars: true,
      aurora: true,
      mountainTint: 0x4a5f8f,
      treeTint: 0x22385e,
      pitColor: 0x0b1428,
      decor: ["candy", "tree-lights", "lamp", "candy", "snowman", "tree-lights"],
      painterlyBackdrop: "backdrops/l3-painterly.png",
    },
    chunks: [
      { kind: "run", length: 500, gifts: 2 },
      { kind: "gap", width: 170 },
      { kind: "run", length: 240, gifts: 2 },
      { kind: "spikes", count: 3 },
      { kind: "run", length: 220, checkpoint: true },
      { kind: "gap", width: 180 },
      { kind: "high", length: 360, gifts: 3 },
      { kind: "island", width: 460, moving: true },
      { kind: "run", length: 260, gifts: 2, snowmen: 1 },
      { kind: "steps" },
      { kind: "spikes", count: 2 },
      { kind: "run", length: 240 },
      { kind: "gap", width: 190 },
      { kind: "run", length: 240, gifts: 2 },
      { kind: "island", width: 480, moving: true },
      { kind: "run", length: 300, gifts: 2, throwers: 1 },
      { kind: "spikes", count: 3 },
      { kind: "run", length: 220 },
      { kind: "gap", width: 200 },
      { kind: "high", length: 400, gifts: 4 },
      { kind: "spikes", count: 2 },
      { kind: "run", length: 260 },
      { kind: "gap", width: 180 },
      { kind: "run", length: 300, gifts: 3 },
    ],
    spawns: [
      { kind: "power-up", powerUp: "double-jump", x: 1684, y: GROUND_TOP - 190 },
      { kind: "gift", x: 1400 },
      { kind: "snowman", x: 3110 },
      { kind: "toy-soldier", x: 6293, patrol: 30 },
    ],
  },
  {
    name: "Candy Cane Lane",
    runSpeed: 305,
    song: "wenceslas",
    theme: {
      skyTop: "#3d3170",
      skyBottom: "#f0a6b4",
      stars: true,
      aurora: false,
      mountainTint: 0xc4b2dc,
      treeTint: 0x463a6a,
      pitColor: 0x261c3f,
      decor: ["gingerbread", "candy", "tree-lights", "lamp", "candy", "gingerbread"],
      painterlyBackdrop: "backdrops/l4-painterly.png",
    },
    // A clear step up from level 3: more pits and spikes, three moving platforms,
    // three toy soldiers and snowball throwers, with a cocoa and a dash to help.
    chunks: [
      { kind: "run", length: 450, gifts: 2 },
      { kind: "gap", width: 200 },
      { kind: "run", length: 540, gifts: 2, snowmen: 2 },
      { kind: "spikes", count: 3 },
      { kind: "run", length: 260 },
      { kind: "island", width: 500, moving: true },
      { kind: "run", length: 560, gifts: 2, throwers: 1 },
      { kind: "gap", width: 210 },
      { kind: "high", length: 400, gifts: 4 },
      { kind: "steps" },
      { kind: "spikes", count: 3 },
      { kind: "run", length: 260, checkpoint: true },
      { kind: "gap", width: 210 },
      { kind: "run", length: 560, gifts: 2, snowmen: 1 },
      { kind: "island", width: 520, moving: true },
      { kind: "run", length: 400, throwers: 1 },
      { kind: "spikes", count: 3 },
      { kind: "run", length: 260 },
      { kind: "gap", width: 200 },
      { kind: "run", length: 640, gifts: 3, snowmen: 2 },
      { kind: "spikes", count: 2 },
      { kind: "run", length: 260 },
      { kind: "island", width: 500, moving: true },
      { kind: "run", length: 560, gifts: 2, throwers: 1 },
      { kind: "gap", width: 210 },
      { kind: "high", length: 360, gifts: 3 },
      { kind: "gap", width: 210 },
      { kind: "run", length: 440, gifts: 3 },
    ],
    spawns: [
      { kind: "power-up", powerUp: "double-jump", x: 4967, y: GROUND_TOP - 190 },
      { kind: "power-up", powerUp: "dash", x: 7328, y: GROUND_TOP - 190 },
      { kind: "toy-soldier", x: 3360, patrol: 40 },
      // Patrols under the low step platform: hop up onto it to get past.
      { kind: "toy-soldier", x: 3720, patrol: 40 },
      { kind: "toy-soldier", x: 10800, patrol: 40 },
    ],
  },
  {
    name: "The Snow King's Ice Palace",
    runSpeed: 310,
    song: "joy",
    boss: true,
    theme: {
      skyTop: "#090d2b",
      skyBottom: "#3a2d6b",
      stars: true,
      aurora: true,
      mountainTint: 0x6a7cb0,
      treeTint: 0x27325f,
      pitColor: 0x060a1c,
      decor: ["ice-crystal", "lamp", "ice-crystal", "tree-lights", "ice-crystal"],
      painterlyBackdrop: "backdrops/l5-painterly.png",
    },
    chunks: [
      { kind: "run", length: 500, gifts: 2 },
      { kind: "gap", width: 190 },
      { kind: "run", length: 420, gifts: 2, snowmen: 1 },
      { kind: "spikes", count: 3 },
      { kind: "run", length: 240 },
      { kind: "island", width: 500, moving: true },
      { kind: "run", length: 560, gifts: 2, throwers: 1 },
      { kind: "gap", width: 200 },
      { kind: "high", length: 400, gifts: 4 },
      { kind: "steps" },
      { kind: "gap", width: 190 },
      { kind: "run", length: 260, checkpoint: true },
      { kind: "spikes", count: 3 },
      { kind: "run", length: 440, gifts: 2, snowmen: 1 },
      { kind: "island", width: 520, moving: true },
      { kind: "run", length: 260, gifts: 2 },
      { kind: "gap", width: 210 },
      { kind: "high", length: 360, gifts: 3 },
      { kind: "spikes", count: 2 },
      { kind: "run", length: 440, throwers: 1 },
      { kind: "gap", width: 200 },
      // No snowman here: the boss fight starts on this stretch.
      { kind: "run", length: 300, gifts: 3 },
    ],
    spawns: [
      { kind: "power-up", powerUp: "shield", x: 6267, y: GROUND_TOP - 190 },
      { kind: "toy-soldier", x: 3260, patrol: 40 },
    ],
  },
];

/** Three gifts in a jump-shaped arc centred on `centerX`. */
function arc(gifts: BuiltLevel["gifts"], centerX: number, spread: number): void {
  gifts.push(
    { x: centerX - spread, y: GIFT_AIR_Y },
    { x: centerX, y: GIFT_PEAK_Y },
    { x: centerX + spread, y: GIFT_AIR_Y },
  );
}

function row(
  gifts: BuiltLevel["gifts"],
  start: number,
  length: number,
  count: number,
  y: number,
): void {
  const step = length / (count + 1);
  for (let index = 1; index <= count; index += 1) {
    gifts.push({ x: Math.round(start + step * index), y });
  }
}

export function buildLevel(def: LevelDef): BuiltLevel {
  const level: BuiltLevel = {
    width: 0,
    goalX: 0,
    ground: [],
    platforms: [],
    spikes: [],
    gifts: [],
    powerUps: [],
    snowmen: [],
    toySoldiers: [],
    throwers: [],
    checkpoints: [],
    movingPlatforms: [],
    decor: [],
  };
  let x = 0;
  let decorIndex = 0;

  const addGround = (start: number, width: number) => {
    const last = level.ground[level.ground.length - 1];
    if (last && last.x + last.w === start) {
      last.w += width;
    } else {
      level.ground.push({ x: start, w: width });
    }
  };

  const addDecor = (start: number, length: number) => {
    for (let at = start + 110; at < start + length - 60; at += 240) {
      level.decor.push({ x: at, key: def.theme.decor[decorIndex % def.theme.decor.length] });
      decorIndex += 1;
    }
  };

  const reach = jumpReach(def.runSpeed);

  def.chunks.forEach((chunk, chunkIndex) => {
    switch (chunk.kind) {
      case "run": {
        addGround(x, chunk.length);
        addDecor(x, chunk.length);
        row(level.gifts, x, chunk.length, chunk.gifts ?? 0, GIFT_GROUND_Y);
        // Keep enemies on the part of the run where they can be jumped safely:
        // not where you land from a pit, and with a full jump of room before the next one.
        const zone = enemyZone(def.chunks[chunkIndex - 1], def.chunks[chunkIndex + 1], chunk, reach);
        const zoneStart = x + zone.start;
        const zoneLength = Math.max(0, chunk.length - zone.start - zone.end);
        const snowmen = chunk.snowmen ?? 0;
        const spacing = zoneLength / (snowmen + 1);
        for (let index = 0; index < snowmen; index += 1) {
          const enemyX = zoneStart + spacing * (index + 1);
          const patrolRange = Math.max(MIN_PATROL, Math.min(90, spacing * 0.35));
          level.snowmen.push({
            x: enemyX,
            left: enemyX - patrolRange,
            right: enemyX + patrolRange,
          });
        }
        const throwers = chunk.throwers ?? 0;
        const throwerSpacing = zoneLength / (throwers + 1);
        for (let index = 0; index < throwers; index += 1) {
          level.throwers.push({ x: zoneStart + throwerSpacing * (index + 1) });
        }
        if (chunk.checkpoint) {
          const checkpointX = x + chunk.length - 72;
          level.checkpoints.push({ x: checkpointX, respawnX: checkpointX + 36 });
        }
        x += chunk.length;
        break;
      }
      case "high":
        addGround(x, chunk.length);
        row(level.gifts, x, chunk.length, chunk.gifts, GIFT_AIR_Y);
        x += chunk.length;
        break;
      case "gap":
        arc(level.gifts, x + chunk.width / 2, chunk.width * 0.4);
        x += chunk.width;
        break;
      case "spikes": {
        const spikesWidth = chunk.count * SPIKE_WIDTH;
        const length = spikesWidth + SPIKE_PADDING * 2;
        addGround(x, length);
        for (let index = 0; index < chunk.count; index += 1) {
          level.spikes.push(x + SPIKE_PADDING + index * SPIKE_WIDTH);
        }
        arc(level.gifts, x + SPIKE_PADDING + spikesWidth / 2, 70);
        x += length;
        break;
      }
      case "steps": {
        const low = { x: x + 120, y: GROUND_TOP - 90, w: 150 };
        const high = { x: x + 340, y: GROUND_TOP - 180, w: 150 };
        addGround(x, 620);
        level.platforms.push(low, high);
        row(level.gifts, low.x, low.w, 2, low.y - 22);
        row(level.gifts, high.x, high.w, 2, high.y - 22);
        level.gifts.push({ x: high.x + high.w / 2, y: high.y - 110 });
        x += 620;
        break;
      }
      case "island": {
        const restY = GROUND_TOP - 60;
        const platform = { x: x + chunk.width / 2 - 70, y: restY, w: 140 };
        if (chunk.moving) {
          level.movingPlatforms.push({
            x: platform.x,
            w: platform.w,
            top: restY - MOVING_PLATFORM_TRAVEL,
            bottom: restY,
          });
        } else {
          level.platforms.push(platform);
        }
        // Moving platforms rise 80px, so float their gifts at the top of the ride.
        const giftY = (chunk.moving ? restY - MOVING_PLATFORM_TRAVEL : restY) - 22;
        row(level.gifts, platform.x, platform.w, 2, giftY);
        x += chunk.width;
        break;
      }
    }
  });

  // Explicit spawn points, placed independently of the chunk layout above.
  for (const spawn of def.spawns ?? []) {
    if (spawn.kind === "gift") {
      level.gifts.push({ x: spawn.x, y: spawn.y ?? GIFT_GROUND_Y });
    } else if (spawn.kind === "power-up") {
      level.powerUps.push({
        x: spawn.x,
        y: spawn.y ?? POWER_UP_GROUND_Y,
        kind: spawn.powerUp,
      });
    } else {
      const patrol = spawn.patrol ?? SPAWN_PATROL_RANGE;
      const enemy = { x: spawn.x, left: spawn.x - patrol, right: spawn.x + patrol };
      if (spawn.kind === "snowman") level.snowmen.push(enemy);
      else level.toySoldiers.push(enemy);
    }
  }

  // Final stretch with Santa's sleigh waiting at the end.
  addGround(x, 760);
  if (def.boss) level.bossX = x + 250;
  level.goalX = x + 460;
  level.width = x + 760;
  return level;
}

/** Horizontal distance of a full jump at this run speed (back to the same height). */
export function jumpReach(runSpeed: number): number {
  return ((2 * JUMP_SPEED) / GRAVITY) * runSpeed;
}

const isPit = (chunk?: Chunk) => chunk?.kind === "gap" || chunk?.kind === "island";

/** Margins (from the start and end of a run chunk) to keep enemies out of. */
function enemyZone(previous: Chunk | undefined, next: Chunk | undefined, run: Chunk, reach: number) {
  // Spikes chunks already have SPIKE_PADDING of flat ground on each side.
  const start = isPit(previous)
    ? LANDING_ROOM
    : previous?.kind === "spikes"
      ? Math.max(TAKEOFF_ROOM, LANDING_ROOM - SPIKE_PADDING)
      : TAKEOFF_ROOM;
  let end = isPit(next)
    ? reach + TAKEOFF_ROOM
    : next?.kind === "spikes"
      ? Math.max(TAKEOFF_ROOM, reach + TAKEOFF_ROOM - SPIKE_PADDING)
      : TAKEOFF_ROOM;
  // Leave the checkpoint flag (near the end of the run) clear, so you never respawn into an enemy.
  if (run.kind === "run" && run.checkpoint) end = Math.max(end, 160);
  return { start: start + ENEMY_HALF_WIDTH, end: end + ENEMY_HALF_WIDTH };
}

/**
 * Lists enemies placed where a player can't get past them fairly: so close after
 * a pit or spikes that the landing hits them, or so close before one that jumping
 * them drops you in. Checked in development (see main.ts).
 */
export function findUnsafeEnemies(def: LevelDef, level = buildLevel(def)): string[] {
  const reach = jumpReach(def.runSpeed);
  const hazards: { start: number; end: number; what: string }[] = [];
  for (let index = 1; index < level.ground.length; index += 1) {
    const before = level.ground[index - 1];
    hazards.push({ start: before.x + before.w, end: level.ground[index].x, what: "pit" });
  }
  for (const spike of level.spikes) hazards.push({ start: spike, end: spike + SPIKE_WIDTH, what: "spikes" });

  const enemies = [
    ...level.snowmen.map((e) => ({ what: "snowman", left: e.left - 13, right: e.right + 13 })),
    ...level.toySoldiers.map((e) => ({ what: "toy soldier", left: e.left - 14, right: e.right + 14 })),
    ...level.throwers.map((e) => ({ what: "snowball thrower", left: e.x - 16, right: e.x + 16 })),
  ];
  const problems: string[] = [];
  for (const enemy of enemies) {
    const at = `${def.name}: ${enemy.what} at x≈${Math.round((enemy.left + enemy.right) / 2)}`;
    for (const hazard of hazards) {
      if (hazard.start < enemy.right && hazard.end > enemy.left) {
        problems.push(`${at} patrols over a ${hazard.what}`);
      } else if (hazard.start >= enemy.right && hazard.start - enemy.right < reach + TAKEOFF_ROOM - MIN_PATROL - 2) {
        problems.push(
          `${at} is only ${Math.round(hazard.start - enemy.right)}px before a ${hazard.what} (needs ${Math.round(reach + TAKEOFF_ROOM)})`,
        );
      } else if (hazard.end <= enemy.left && enemy.left - hazard.end < LANDING_ROOM - MIN_PATROL - 2) {
        problems.push(`${at} is only ${Math.round(enemy.left - hazard.end)}px after a ${hazard.what} (needs ${LANDING_ROOM})`);
      }
    }
  }
  return problems;
}
