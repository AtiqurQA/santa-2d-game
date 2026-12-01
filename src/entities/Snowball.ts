import Phaser from "phaser";

const SNOWBALL_SPEED = 360;

export class Snowball extends Phaser.Physics.Arcade.Sprite {
  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    targetX: number,
    targetY: number,
    playerVelocityX: number,
    playerVelocityY: number,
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
    const closingSpeed = SNOWBALL_SPEED - direction * playerVelocityX;
    const flightTime = Math.max(0.08, Math.abs(horizontalDistance) / Math.max(60, closingSpeed));
    // Predict the elf's position while both bodies continue under the same gravity.
    const verticalVelocity = (targetY - y) / flightTime + playerVelocityY;
    body.setVelocity(direction * SNOWBALL_SPEED, verticalVelocity);
    body.setAngularVelocity(direction * 260);
  }
}
