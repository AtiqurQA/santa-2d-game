export type PowerUpKind = "shield" | "dash" | "double-jump";

export interface PowerUpState {
  shieldAvailable: boolean;
  dashAvailable: boolean;
  dashSeconds: number;
  doubleJumpAvailable: boolean;
  doubleJumpSeconds: number;
}

export const DASH_DURATION_SECONDS = 4;
export const DOUBLE_JUMP_DURATION_SECONDS = 8;

export function isPowerUpKind(value: unknown): value is PowerUpKind {
  return value === "shield" || value === "dash" || value === "double-jump";
}

export function createPowerUpState(): PowerUpState {
  return {
    shieldAvailable: false,
    dashAvailable: false,
    dashSeconds: 0,
    doubleJumpAvailable: false,
    doubleJumpSeconds: 0,
  };
}

export function collectPowerUp(state: PowerUpState, kind: PowerUpKind): PowerUpState {
  switch (kind) {
    case "shield":
      return { ...state, shieldAvailable: true };
    case "dash":
      return { ...state, dashAvailable: true };
    case "double-jump":
      return {
        ...state,
        doubleJumpAvailable: true,
        doubleJumpSeconds: DOUBLE_JUMP_DURATION_SECONDS,
      };
  }
}

export function tickPowerUps(state: PowerUpState, deltaSeconds: number): PowerUpState {
  const delta = Math.max(0, deltaSeconds);
  const dashSeconds = Math.max(0, state.dashSeconds - delta);
  const doubleJumpSeconds = Math.max(0, state.doubleJumpSeconds - delta);

  return {
    ...state,
    dashSeconds,
    doubleJumpSeconds,
    doubleJumpAvailable: state.doubleJumpAvailable && doubleJumpSeconds > 0,
  };
}

export function activateDash(state: PowerUpState): { state: PowerUpState; activated: boolean } {
  if (!state.dashAvailable || state.dashSeconds > 0) return { state, activated: false };

  return {
    state: {
      ...state,
      dashAvailable: false,
      dashSeconds: DASH_DURATION_SECONDS,
    },
    activated: true,
  };
}

export function consumeShield(state: PowerUpState): { state: PowerUpState; blocked: boolean } {
  if (!state.shieldAvailable) return { state, blocked: false };
  return { state: { ...state, shieldAvailable: false }, blocked: true };
}

export function consumeDoubleJump(state: PowerUpState): { state: PowerUpState; consumed: boolean } {
  if (!state.doubleJumpAvailable || state.doubleJumpSeconds <= 0) return { state, consumed: false };
  return {
    state: { ...state, doubleJumpAvailable: false, doubleJumpSeconds: 0 },
    consumed: true,
  };
}

/** The top edge of something the elf can stand on, moving vertically at `velocityY` px/s. */
export interface LandingSurface {
  left: number;
  right: number;
  top: number;
  velocityY?: number;
}

/** The elf's body while airborne: feet position, side edges and velocity in px/s. */
export interface FallingBody {
  left: number;
  right: number;
  bottom: number;
  velocityX: number;
  velocityY: number;
}

/**
 * Will the elf touch down on one of `surfaces` within `seconds`?
 *
 * A jump pressed just before landing is buffered and fires as a normal jump on
 * touchdown, so it must not spend the hot-cocoa double jump.
 */
export function landsWithin(
  body: FallingBody,
  surfaces: readonly LandingSurface[],
  seconds: number,
  gravity: number,
): boolean {
  if (seconds <= 0) return false;

  for (const surface of surfaces) {
    const gap = surface.top - body.bottom;
    // Only surfaces at or below the feet can be landed on (platforms are one-way).
    if (gap < -1) continue;

    // Feet and surface meet when 0.5·g·t² + relativeVelocity·t − gap = 0.
    const relativeVelocity = body.velocityY - (surface.velocityY ?? 0);
    const time = (-relativeVelocity + Math.sqrt(relativeVelocity ** 2 + 2 * gravity * Math.max(0, gap))) / gravity;
    if (time > seconds) continue;

    const drift = body.velocityX * time;
    if (body.right + drift > surface.left && body.left + drift < surface.right) return true;
  }
  return false;
}
