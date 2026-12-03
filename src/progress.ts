import { LEVELS, buildLevel } from "./levels";

/** Points for the run score shown on the results screen. Tweak freely. */
export const POINTS = {
  gift: 100,
  star: 500,
  lifeLeft: 1000,
  finish: 2000,
};

/** Stars for one level: 40% of its gifts = 1, 75% = 2, all of them = 3. */
export function starsFor(gifts: number, total: number): number {
  const ratio = total === 0 ? 0 : gifts / total;
  return ratio >= 1 ? 3 : ratio >= 0.75 ? 2 : ratio >= 0.4 ? 1 : 0;
}

export interface LevelSummary {
  name: string;
  /** null if the level was never finished in this run. */
  gifts: number | null;
  total: number;
  stars: number;
}

export interface RunSummary {
  levels: LevelSummary[];
  completed: boolean;
  gifts: number;
  stars: number;
  livesLeft: number;
  score: number;
  breakdown: { label: string; points: number }[];
}

const giftTotals = LEVELS.map((level) => buildLevel(level).gifts.length);

/**
 * @param results gifts collected per finished level (index = level)
 * @param livesLeft hearts remaining at the end (only counted when the run was completed)
 */
export function summarizeRun(results: (number | undefined)[], livesLeft: number, completed: boolean): RunSummary {
  const levels = LEVELS.map((level, index) => {
    const gifts = results[index];
    const total = giftTotals[index];
    return {
      name: level.name,
      gifts: gifts ?? null,
      total,
      stars: gifts === undefined ? 0 : starsFor(gifts, total),
    };
  });
  const gifts = levels.reduce((sum, level) => sum + (level.gifts ?? 0), 0);
  const stars = levels.reduce((sum, level) => sum + level.stars, 0);
  const lives = completed ? livesLeft : 0;

  const breakdown = [
    { label: `Gifts ${gifts} × ${POINTS.gift}`, points: gifts * POINTS.gift },
    { label: `Stars ${stars} × ${POINTS.star}`, points: stars * POINTS.star },
  ];
  if (completed) {
    breakdown.push(
      { label: `Lives left ${lives} × ${POINTS.lifeLeft}`, points: lives * POINTS.lifeLeft },
      { label: "Christmas saved bonus", points: POINTS.finish },
    );
  }
  const score = breakdown.reduce((sum, item) => sum + item.points, 0);
  return { levels, completed, gifts, stars, livesLeft: lives, score, breakdown };
}
