import { describe, expect, it } from "vitest";
import {
  activateDash,
  collectPowerUp,
  consumeDoubleJump,
  consumeShield,
  createPowerUpState,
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
