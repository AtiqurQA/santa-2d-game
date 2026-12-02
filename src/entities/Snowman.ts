import Phaser from "phaser";
import { GROUND_TOP } from "../config";
import { getSnowmanMovement, SNOWMAN_PATROL_SPEED, type Direction } from "../enemyMovement";

export interface SnowmanSpawn {
  x: number;
  left: number;
  right: number;
}

export class Snowman extends Phaser.Physics.Arcade.Sprite {
  private direction: Direction = 1;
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
    this.setVelocityX(SNOWMAN_PATROL_SPEED);
  }

  updatePatrol(playerX: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    const movement = getSnowmanMovement(
      {
        x: this.x,
        left: this.left,
        right: this.right,
        direction: this.direction,
        blockedLeft: body.blocked.left,
        blockedRight: body.blocked.right,
      },
      playerX,
    );
    this.direction = movement.direction;
    this.setVelocityX(movement.velocityX);
    this.setFlipX(movement.flipX);
  }
}
