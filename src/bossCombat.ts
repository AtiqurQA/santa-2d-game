export interface BossStompState {
  hitsRemaining: number;
  defeated: boolean;
}

export function resolveBossStomp(state: BossStompState): BossStompState {
  if (state.defeated) return state;

  const hitsRemaining = Math.max(0, state.hitsRemaining - 1);
  return { hitsRemaining, defeated: hitsRemaining === 0 };
}
