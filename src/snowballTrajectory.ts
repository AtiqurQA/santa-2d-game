export interface SnowballTrajectoryInput {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  playerVelocityX: number;
  playerVelocityY: number;
  playerGrounded: boolean;
  gravityY: number;
}

export interface SnowballTrajectory {
  direction: -1 | 1;
  flightTime: number;
  velocityX: number;
  velocityY: number;
}

const SNOWBALL_SPEED = 520;

export function calculateSnowballTrajectory({
  x,
  y,
  targetX,
  targetY,
  playerVelocityX,
  playerVelocityY,
  playerGrounded,
  gravityY,
}: SnowballTrajectoryInput): SnowballTrajectory {
  const horizontalDistance = targetX - x;
  const direction = horizontalDistance > 0 ? 1 : -1;
  const closingSpeed = SNOWBALL_SPEED - direction * playerVelocityX;
  const flightTime = Math.max(0.08, Math.abs(horizontalDistance) / Math.max(60, closingSpeed));
  const targetGravityY = playerGrounded ? 0 : gravityY;
  const velocityY =
    (targetY - y) / flightTime +
    playerVelocityY +
    (targetGravityY - gravityY) * flightTime * 0.5;

  return {
    direction,
    flightTime,
    velocityX: direction * SNOWBALL_SPEED,
    velocityY,
  };
}
