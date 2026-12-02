import Phaser from "phaser";
import { calculateSnowballTrajectory } from "../snowballTrajectory";

export class Snowball extends Phaser.Physics.Arcade.Sprite {
  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    targetX: number,
    targetY: number,
    playerVelocityX: number,
    playerVelocityY: number,
    playerGrounded: boolean,
  ) {
    super(scene, x, y, "snowball");
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(6);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(14, 14);
    body.setAllowGravity(true);

    const trajectory = calculateSnowballTrajectory({
      x,
      y,
      targetX,
      targetY,
      playerVelocityX,
      playerVelocityY,
      playerGrounded,
      gravityY: scene.physics.world.gravity.y,
    });
    body.setVelocity(trajectory.velocityX, trajectory.velocityY);
    body.setAngularVelocity(trajectory.direction * 260);
  }
}
