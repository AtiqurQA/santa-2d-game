/**
 * Hearts at the start of a run. They carry across levels. When they run out the elf
 * is on its last life and gets one more try; dying on that last life is game over.
 */
export const START_LIVES = 3;
export const PRESENTS_REQUIRED_RATIO = 0.5;

export const VIEW_WIDTH = 960;
export const VIEW_HEIGHT = 540;
export const GROUND_TOP = 470;
export const GROUND_DEPTH = 100;

export const GRAVITY = 1400;
export const JUMP_SPEED = 640;
/** Releasing jump while rising multiplies upward speed by this (short hops). */
export const JUMP_CUT = 0.45;
/** Seconds after leaving a ledge during which a jump still counts. */
export const COYOTE_TIME = 0.1;
/** Seconds a jump press is remembered before landing. */
export const JUMP_BUFFER = 0.13;
/** Speed multipliers while holding right (boost) or left (brake). */
export const BOOST = 1.3;
export const BRAKE = 0.55;
/** How quickly horizontal speed eases toward its target (higher is snappier). */
export const ACCELERATION = 7;
