import Phaser from "phaser";
import { GRAVITY } from "../config";

const SNOWBALL_SPEED = 360;

export class Snowball extends Phaser.Physics.Arcade.Sprite {
  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    targetX: number,
    targetY: number,
    playerSpeed: number,
  ) {
    super(scene, x, y, "snowball");
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(6);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(14, 14);
    body.setAllowGravity(true);

    const horizontalDistance = targetX - x;
    const direction = Math.sign(horizontalDistance) || -1;
    const flightTime = Math.max(
      0.18,
      Math.abs(horizontalDistance) / (SNOWBALL_SPEED + Math.max(0, playerSpeed)),
    );
    const verticalVelocity = (targetY - y - 0.5 * GRAVITY * flightTime ** 2) / flightTime;
    body.setVelocity(direction * SNOWBALL_SPEED, verticalVelocity);
    body.setAngularVelocity(direction * 260);
  }
}
