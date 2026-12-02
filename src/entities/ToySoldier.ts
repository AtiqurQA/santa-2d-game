import Phaser from "phaser";
import { GROUND_TOP } from "../config";
import {
  getToySoldierMovement,
  TOY_SOLDIER_PATROL_SPEED,
  type Direction,
} from "../enemyMovement";

export interface ToySoldierSpawn {
  x: number;
  left: number;
  right: number;
}

export class ToySoldier extends Phaser.Physics.Arcade.Sprite {
  private direction: Direction = 1;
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
      .setVelocityX(TOY_SOLDIER_PATROL_SPEED);
  }

  updatePatrol(): void {
    if (this.defeated) return;

    const body = this.body as Phaser.Physics.Arcade.Body;
    const movement = getToySoldierMovement({
      x: this.x,
      left: this.left,
      right: this.right,
      direction: this.direction,
      blockedLeft: body.blocked.left,
      blockedRight: body.blocked.right,
    });
    this.direction = movement.direction;
    this.setVelocityX(movement.velocityX);
    this.setFlipX(movement.flipX);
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
