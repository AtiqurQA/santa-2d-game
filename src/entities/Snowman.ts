import Phaser from "phaser";
import { GROUND_TOP } from "../config";

const PATROL_SPEED = 70;
const CHARGE_SPEED = 135;
const CHARGE_DISTANCE = 260;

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
    this.setVelocityX(PATROL_SPEED);
  }

  updatePatrol(playerX: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    if (body.blocked.left || this.x <= this.left) this.direction = 1;
    else if (body.blocked.right || this.x >= this.right) this.direction = -1;
    else if (playerX < this.x && this.x - playerX < CHARGE_DISTANCE) this.direction = -1;

    const charging = playerX < this.x && this.x - playerX < CHARGE_DISTANCE && this.direction < 0;
    this.setVelocityX(this.direction * (charging ? CHARGE_SPEED : PATROL_SPEED));
    this.setFlipX(this.direction < 0);
  }
}
