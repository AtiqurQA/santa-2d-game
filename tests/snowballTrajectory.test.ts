import { describe, expect, it } from "vitest";
import { calculateSnowballTrajectory } from "../src/snowballTrajectory";

function assertProjectileMeetsTarget(
  input: Parameters<typeof calculateSnowballTrajectory>[0],
): ReturnType<typeof calculateSnowballTrajectory> {
  const trajectory = calculateSnowballTrajectory(input);
  const flight = trajectory.flightTime;
  const projectileX = input.x + trajectory.velocityX * flight;
  const projectileY = input.y + trajectory.velocityY * flight + 0.5 * input.gravityY * flight ** 2;
  const targetX = input.targetX + input.playerVelocityX * flight;
  const targetY =
    input.targetY +
    (input.playerGrounded ? 0 : input.playerVelocityY * flight + 0.5 * input.gravityY * flight ** 2);

  expect(projectileX).toBeCloseTo(targetX);
  expect(projectileY).toBeCloseTo(targetY);
  return trajectory;
}

describe("snowball trajectory", () => {
  it("aims for a grounded player without assuming the player falls", () => {
    const trajectory = assertProjectileMeetsTarget({
      x: 0,
      y: 120,
      targetX: 520,
      targetY: 100,
      playerVelocityX: 0,
      playerVelocityY: 0,
      playerGrounded: true,
      gravityY: 1000,
    });

    expect(trajectory.direction).toBe(1);
    expect(trajectory.velocityX).toBe(520);
  });

  it("leads an airborne player and aims in the correct direction", () => {
    const trajectory = assertProjectileMeetsTarget({
      x: 400,
      y: 240,
      targetX: 200,
      targetY: 300,
      playerVelocityX: -180,
      playerVelocityY: -90,
      playerGrounded: false,
      gravityY: 980,
    });

    expect(trajectory.direction).toBe(-1);
    expect(trajectory.velocityX).toBe(-520);
  });
});
