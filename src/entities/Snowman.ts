import Phaser from "phaser";
import { GROUND_TOP } from "../config";

export interface SnowmanSpawn {
  x: number;
  left: number;
  right: number;
}

export class Snowman extends Phaser.Physics.Arcade.Sprite {
  private direction = 1;
  private readonly left: number;
  private readonly right: number;

  constructor(scene: Phaser.Scene, spawn: SnowmanSpawn) {
    super(scene, spawn.x, GROUND_TOP - 28, "snowman");
    this.left = spawn.left;
    this.right = spawn.right;
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setSize(26, 44).setOffset(9, 14);
    this.setCollideWorldBounds(true).setDepth(5);
    this.setVelocityX(55);
  }

  updatePatrol(): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (body.blocked.left || this.x <= this.left) this.direction = 1;
    else if (body.blocked.right || this.x >= this.right) this.direction = -1;

    this.setVelocityX(this.direction * 55);
    this.setFlipX(this.direction < 0);
  }
}
