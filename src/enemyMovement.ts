export type Direction = -1 | 1;

export interface PatrolState {
  x: number;
  left: number;
  right: number;
  direction: Direction;
  blockedLeft: boolean;
  blockedRight: boolean;
}

export interface EnemyMovement {
  direction: Direction;
  velocityX: number;
  flipX: boolean;
}

export const SNOWMAN_PATROL_SPEED = 70;
const SNOWMAN_CHARGE_SPEED = 135;
const SNOWMAN_CHARGE_DISTANCE = 260;
export const TOY_SOLDIER_PATROL_SPEED = 76;

function patrolDirection({ x, left, right, direction, blockedLeft, blockedRight }: PatrolState): Direction {
  if (blockedLeft || x <= left) return 1;
  if (blockedRight || x >= right) return -1;
  return direction;
}

export function getToySoldierMovement(state: PatrolState): EnemyMovement {
  const direction = patrolDirection(state);
  return {
    direction,
    velocityX: direction * TOY_SOLDIER_PATROL_SPEED,
    flipX: direction < 0,
  };
}

export function getSnowmanMovement(state: PatrolState, playerX: number): EnemyMovement {
  let direction = patrolDirection(state);
  const atLeftBoundary = state.blockedLeft || state.x <= state.left;
  if (!atLeftBoundary && playerX < state.x && state.x - playerX < SNOWMAN_CHARGE_DISTANCE) direction = -1;

  const charging = playerX < state.x && state.x - playerX < SNOWMAN_CHARGE_DISTANCE && direction < 0;
  return {
    direction,
    velocityX: direction * (charging ? SNOWMAN_CHARGE_SPEED : SNOWMAN_PATROL_SPEED),
    flipX: direction < 0,
  };
}
