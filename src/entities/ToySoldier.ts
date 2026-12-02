import Phaser from "phaser";
import { GROUND_TOP } from "../config";

const PATROL_SPEED = 76;

export interface ToySoldierSpawn {
  x: number;
  left: number;
  right: number;
}

export class ToySoldier extends Phaser.Physics.Arcade.Sprite {
  private direction = 1;
  private defeated = false;
  private readonly left: number;
  private readonly right: number;

  constructor(scene: Phaser.Scene, spawn: ToySoldierSpawn) {
    super(scene, spawn.x, GROUND_TOP, "toy-soldier");
    this.left = spawn.left;
    this.right = spawn.right;
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setOrigin(0.5, 1)
      .setSize(28, 48)
      .setOffset(12, 12)
      .setCollideWorldBounds(true)
      .setDepth(5)
      .setVelocityX(PATROL_SPEED);
  }

  updatePatrol(): void {
    if (this.defeated) return;

    const body = this.body as Phaser.Physics.Arcade.Body;
    if (body.blocked.left || this.x <= this.left) this.direction = 1;
    else if (body.blocked.right || this.x >= this.right) this.direction = -1;

    this.setVelocityX(this.direction * PATROL_SPEED);
    this.setFlipX(this.direction < 0);
  }

  defeat(): void {
    if (this.defeated) return;
    this.defeated = true;
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.enable = false;
    this.setVelocity(0, 0);
    this.scene.tweens.add({
      targets: this,
      angle: 90,
      alpha: 0,
      duration: 280,
      onComplete: () => this.destroy(),
    });
  }
}
