import Phaser from "phaser";
import { GROUND_TOP } from "../config";

export type SnowballLaunch = (
  x: number,
  y: number,
  targetX: number,
  targetY: number,
  playerSpeed: number,
) => void;

export class SnowmanThrower extends Phaser.Physics.Arcade.Sprite {
  private cooldown = 0.3;
  private windUp = 0;

  constructor(scene: Phaser.Scene, x: number, private readonly launch: SnowballLaunch) {
    super(scene, x, GROUND_TOP, "snowman");
    scene.add.existing(this);
    scene.physics.add.existing(this, true);

    this.setOrigin(0.5, 1).setDepth(5).setFlipX(true);
    const body = this.body as Phaser.Physics.Arcade.StaticBody;
    body.setSize(26, 44).setOffset(9, 14);
    body.updateFromGameObject();
  }

  step(delta: number, playerX: number, playerY: number, playerSpeed: number): void {
    const distance = this.x - playerX;
    if (distance <= 32) {
      this.windUp = 0;
      this.clearTint();
      return;
    }
    if (distance > 520) return;

    if (this.windUp > 0) {
      this.windUp -= delta;
      this.setTint(Math.floor(this.scene.time.now / 90) % 2 === 0 ? 0xffd34f : 0xff8a70);
      if (this.windUp <= 0) {
        this.clearTint();
        this.launch(this.x - 18, GROUND_TOP - 38, playerX, playerY, playerSpeed);
        this.cooldown = 2.4;
      }
      return;
    }

    this.cooldown -= delta;
    if (this.cooldown <= 0) this.windUp = 0.55;
  }
}
