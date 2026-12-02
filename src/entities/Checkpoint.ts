import Phaser from "phaser";
import { GROUND_TOP } from "../config";

export class Checkpoint extends Phaser.Physics.Arcade.Sprite {
  constructor(
    scene: Phaser.Scene,
    x: number,
    readonly respawnX: number,
    active: boolean,
  ) {
    super(scene, x, GROUND_TOP, "checkpoint");
    scene.add.existing(this);
    scene.physics.add.existing(this, true);

    this.setOrigin(0.5, 1).setDepth(4);
    this.setActiveCheckpoint(active);
    const body = this.body as Phaser.Physics.Arcade.StaticBody;
    body.setSize(26, 42).setOffset(3, 22);
    body.updateFromGameObject();
  }

  setActiveCheckpoint(active: boolean): void {
    if (active) this.setTint(0xffd34f);
    else this.clearTint();
  }
}
