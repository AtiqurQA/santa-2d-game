import Phaser from "phaser";
import { GROUND_TOP } from "../config";

export type SnowballLaunch = (
  x: number,
  y: number,
  targetX: number,
  targetY: number,
  playerVelocityX: number,
  playerVelocityY: number,
  playerGrounded: boolean,
) => void;

export class SnowmanThrower extends Phaser.Physics.Arcade.Sprite {
  private cooldown = 0.18;
  private windUp = 0;
  private burstShotsRemaining = 0;
  private burstDelay = 0;
  private static readonly NOTICE_DISTANCE = 440;

  constructor(scene: Phaser.Scene, x: number, private readonly launch: SnowballLaunch) {
    super(scene, x, GROUND_TOP, "snowman");
    scene.add.existing(this);
    scene.physics.add.existing(this, true);

    this.setOrigin(0.5, 1).setDepth(5).setFlipX(true);
    const body = this.body as Phaser.Physics.Arcade.StaticBody;
    body.setSize(26, 44).setOffset(9, 14);
    body.updateFromGameObject();
  }

  step(
    delta: number,
    playerX: number,
    playerY: number,
    playerVelocityX: number,
    playerVelocityY: number,
    playerGrounded: boolean,
  ): void {
    const distance = this.x - playerX;
    this.setFlipX(distance > 0);
    if (distance <= 32) {
      this.windUp = 0;
      this.burstShotsRemaining = 0;
      this.clearTint();
      return;
    }
    if (distance > SnowmanThrower.NOTICE_DISTANCE) return;

    if (this.burstShotsRemaining > 0) {
      this.burstDelay -= delta;
      if (this.burstDelay <= 0) {
        this.throwAt(playerX, playerY, playerVelocityX, playerVelocityY, playerGrounded);
        this.burstShotsRemaining -= 1;
      }
      return;
    }

    if (this.windUp > 0) {
      this.windUp -= delta;
      this.setTint(Math.floor(this.scene.time.now / 90) % 2 === 0 ? 0xffd34f : 0xff8a70);
      if (this.windUp <= 0) {
        this.clearTint();
        this.throwAt(playerX, playerY, playerVelocityX, playerVelocityY, playerGrounded);
        this.burstShotsRemaining = 1;
        this.burstDelay = 0.34;
        this.cooldown = 1.8;
      }
      return;
    }

    this.cooldown -= delta;
    if (this.cooldown <= 0) this.windUp = 0.32;
  }

  private throwAt(
    playerX: number,
    playerY: number,
    playerVelocityX: number,
    playerVelocityY: number,
    playerGrounded: boolean,
  ): void {
    this.launch(
      this.x - 18,
      GROUND_TOP - 38,
      playerX,
      playerY,
      playerVelocityX,
      playerVelocityY,
      playerGrounded,
    );
  }
}
