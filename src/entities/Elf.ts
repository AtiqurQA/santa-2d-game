import Phaser from "phaser";

export class Elf {
  readonly physicsBody: Phaser.Physics.Arcade.Sprite;
  readonly sprite: Phaser.GameObjects.Sprite;

  constructor(private readonly scene: Phaser.Scene, x: number, groundY: number) {
    this.physicsBody = scene.physics.add.sprite(x, groundY - 30, "elf-idle").setVisible(false);
    this.physicsBody.setSize(18, 33).setOffset(7, 6);
    this.physicsBody.setCollideWorldBounds(true);

    this.sprite = scene.add.sprite(x, groundY, "elf-idle").setOrigin(0.5, 1).setDepth(6);
    scene.events.on("postupdate", this.sync);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.events.off("postupdate", this.sync);
    });
  }

  updateVisual(
    body: Phaser.Physics.Arcade.Body,
    grounded: boolean,
    runSpeed: number,
    frozen: boolean,
    invulnerability: number,
  ): number {
    const speed = Math.abs(body.velocity.x);
    // Face the way the elf is moving (it can run backwards in the boss fight).
    if (body.velocity.x < -20) this.sprite.setFlipX(true);
    else if (body.velocity.x > 20) this.sprite.setFlipX(false);
    if (!grounded) {
      this.sprite.anims.stop();
      this.sprite.setTexture("elf-jump");
      this.sprite.setAngle(Phaser.Math.Clamp(body.velocity.y / 60, -8, 10));
    } else if (speed > 30) {
      this.sprite.play("elf-run", true);
      this.sprite.anims.timeScale = Phaser.Math.Clamp(speed / runSpeed, 0.5, 1.5);
      this.sprite.setAngle(0);
    } else {
      this.sprite.anims.stop();
      this.sprite.setTexture("elf-idle");
      this.sprite.setAngle(0);
    }

    if (frozen) this.sprite.setTint(0x9bd5ed);
    else this.sprite.clearTint();
    this.sprite.setAlpha(
      invulnerability > 0 && Math.floor(invulnerability * 12) % 2 === 0 ? 0.45 : 1,
    );
    return speed;
  }

  squash(scaleX: number, scaleY: number): void {
    this.scene.tweens.killTweensOf(this.sprite);
    this.sprite.setScale(scaleX, scaleY);
    this.scene.tweens.add({
      targets: this.sprite,
      scaleX: 1,
      scaleY: 1,
      duration: 180,
      ease: "Back.out",
    });
  }

  private sync = (): void => {
    const body = this.physicsBody.body as Phaser.Physics.Arcade.Body | null;
    if (body) this.sprite.setPosition(body.center.x, body.bottom + 1);
  };
}
