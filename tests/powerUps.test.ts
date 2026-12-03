import { describe, expect, it } from "vitest";
import {
  activateDash,
  collectPowerUp,
  consumeDoubleJump,
  consumeShield,
  createPowerUpState,
  landsWithin,
  tickPowerUps,
} from "../src/powerUps";

describe("snowflake shield", () => {
  it("blocks one hit and is consumed", () => {
    const state = collectPowerUp(createPowerUpState(), "shield");
    const firstHit = consumeShield(state);
    const nextHit = consumeShield(firstHit.state);

    expect(firstHit.blocked).toBe(true);
    expect(nextHit.blocked).toBe(false);
  });
});

describe("peppermint dash", () => {
  it("waits for activation, then expires after its four-second burst", () => {
    const collected = collectPowerUp(createPowerUpState(), "dash");
    const activation = activateDash(collected);
    const expired = tickPowerUps(activation.state, 4);

    expect(activation.activated).toBe(true);
    expect(activation.state.dashAvailable).toBe(false);
    expect(activation.state.dashSeconds).toBe(4);
    expect(expired.dashSeconds).toBe(0);
    expect(activateDash(expired).activated).toBe(false);
  });
});

describe("hot-cocoa double jump", () => {
  it("allows one extra jump and expires if unused", () => {
    const collected = collectPowerUp(createPowerUpState(), "double-jump");
    const almostExpired = tickPowerUps(collected, 7.9);
    const jump = consumeDoubleJump(almostExpired);
    const unusedExpired = tickPowerUps(collected, 8);

    expect(almostExpired.doubleJumpAvailable).toBe(true);
    expect(jump.consumed).toBe(true);
    expect(jump.state.doubleJumpAvailable).toBe(false);
    expect(unusedExpired.doubleJumpAvailable).toBe(false);
  });
});

describe("landsWithin (keeps a buffered jump from wasting the double jump)", () => {
  const gravity = 1400;
  const ground = { left: 0, right: 1000, top: 470 };
  const falling = { left: 100, right: 120, bottom: 460, velocityX: 250, velocityY: 300 };

  it("sees a landing just ahead", () => {
    expect(landsWithin(falling, [ground], 0.13, gravity)).toBe(true);
  });

  it("ignores ground that is too far below to reach in time", () => {
    expect(landsWithin({ ...falling, bottom: 300 }, [ground], 0.13, gravity)).toBe(false);
  });

  it("ignores a pit: no surface under where the elf will be", () => {
    expect(landsWithin(falling, [{ left: 0, right: 90, top: 470 }], 0.13, gravity)).toBe(false);
  });

  it("ignores one-way platforms the elf is already below", () => {
    expect(landsWithin(falling, [{ left: 0, right: 1000, top: 400 }], 0.13, gravity)).toBe(false);
  });

  it("allows for horizontal drift onto a ledge", () => {
    // Feet end at x=120 now, but drift ~20px right before touching down.
    expect(landsWithin({ ...falling, bottom: 440 }, [{ left: 135, right: 400, top: 470 }], 0.13, gravity)).toBe(true);
  });

  it("accounts for a platform rising toward the elf", () => {
    const high = { ...falling, bottom: 400, velocityY: 0 };
    expect(landsWithin(high, [{ left: 0, right: 1000, top: 420 }], 0.13, gravity)).toBe(false);
    expect(landsWithin(high, [{ left: 0, right: 1000, top: 420, velocityY: -160 }], 0.13, gravity)).toBe(true);
  });
});
