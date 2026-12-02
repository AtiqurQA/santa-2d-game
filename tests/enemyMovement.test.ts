import { describe, expect, it } from "vitest";
import { getSnowmanMovement, getToySoldierMovement, type PatrolState } from "../src/enemyMovement";

const patrol: PatrolState = {
  x: 200,
  left: 100,
  right: 300,
  direction: 1,
  blockedLeft: false,
  blockedRight: false,
};

describe("toy soldier movement", () => {
  it("reverses at patrol limits and faces the direction it walks", () => {
    expect(getToySoldierMovement({ ...patrol, x: 100, direction: -1 })).toEqual({
      direction: 1,
      velocityX: 76,
      flipX: false,
    });
    expect(getToySoldierMovement({ ...patrol, blockedRight: true })).toEqual({
      direction: -1,
      velocityX: -76,
      flipX: true,
    });
  });
});

describe("snowman movement", () => {
  it("charges left toward a nearby player", () => {
    expect(getSnowmanMovement(patrol, 0)).toEqual({
      direction: -1,
      velocityX: -135,
      flipX: true,
    });
  });

  it("does not charge outside its range or when the player is to its right", () => {
    expect(getSnowmanMovement(patrol, -60)).toEqual({
      direction: 1,
      velocityX: 70,
      flipX: false,
    });
    expect(getSnowmanMovement(patrol, 240)).toEqual({
      direction: 1,
      velocityX: 70,
      flipX: false,
    });
  });

  it("turns away from a left wall instead of charging into it", () => {
    expect(getSnowmanMovement({ ...patrol, x: 100, direction: -1, blockedLeft: true }, 0)).toEqual({
      direction: 1,
      velocityX: 70,
      flipX: false,
    });
  });
});
