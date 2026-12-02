import Phaser from "phaser";
import { GROUND_TOP } from "../config";

export class SnowmanBoss extends Phaser.Physics.Arcade.Sprite {
  readonly homeX: number;
  hitsRemaining = 3;
  defeated = false;

  constructor(scene: Phaser.Scene, x: number) {
    super(scene, x, GROUND_TOP, "snowman-boss");
    this.homeX = x;
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setOrigin(0.5, 1).setDepth(5).setImmovable(true);
    this.setSize(66, 98).setOffset(7, 8);
    (this.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
  }

  stomp(): number {
    if (this.defeated) return this.hitsRemaining;

    this.hitsRemaining -= 1;
    if (this.hitsRemaining === 0) {
      this.defeated = true;
      (this.body as Phaser.Physics.Arcade.Body).enable = false;
      this.setVelocity(0, 0);
    }
    return this.hitsRemaining;
  }
}
