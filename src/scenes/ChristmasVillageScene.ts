import Phaser from "phaser";

const VIEW_WIDTH = 960;
const VIEW_HEIGHT = 540;
const LEVEL_WIDTH = 2600;
const GROUND_TOP = 470;
const PLAYER_SPEED = 260;
const JUMP_SPEED = 470;

export class ChristmasVillageScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private leftKey!: Phaser.Input.Keyboard.Key;
  private rightKey!: Phaser.Input.Keyboard.Key;
  private jumpKey!: Phaser.Input.Keyboard.Key;

  constructor() {
    super("ChristmasVillage");
  }

  create(): void {
    this.createTextures();
    this.createBackdrop();
    this.createPlatforms();
    this.createPlayer();
    this.createControls();

    this.physics.world.setBounds(0, 0, LEVEL_WIDTH, VIEW_HEIGHT);
    this.cameras.main.setBounds(0, 0, LEVEL_WIDTH, VIEW_HEIGHT);
    this.cameras.main.startFollow(this.player, true, 0.08, 0.08);
    this.cameras.main.setDeadzone(220, 100);
    this.add
      .text(VIEW_WIDTH / 2, 28, "CHRISTMAS VILLAGE", {
        fontFamily: "monospace",
        fontSize: "16px",
        color: "#fff8dc",
        stroke: "#31566a",
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(10);
  }

  update(): void {
    const movingLeft = this.cursors.left.isDown || this.leftKey.isDown;
    const movingRight = this.cursors.right.isDown || this.rightKey.isDown;

    if (movingLeft === movingRight) {
      this.player.setVelocityX(0);
    } else if (movingLeft) {
      this.player.setVelocityX(-PLAYER_SPEED);
      this.player.setFlipX(true);
    } else {
      this.player.setVelocityX(PLAYER_SPEED);
      this.player.setFlipX(false);
    }

    const jumpPressed =
      Phaser.Input.Keyboard.JustDown(this.cursors.up) ||
      Phaser.Input.Keyboard.JustDown(this.cursors.space) ||
      Phaser.Input.Keyboard.JustDown(this.jumpKey);

    if (jumpPressed && this.player.body?.blocked.down) {
      this.player.setVelocityY(-JUMP_SPEED);
    }
  }

  private createPlayer(): void {
    this.player = this.physics.add.sprite(120, GROUND_TOP - 42, "elf");
    this.player.setCollideWorldBounds(true);
    this.player.setBodySize(22, 36).setOffset(5, 4);
    this.player.setDepth(5);
    this.physics.add.collider(this.player, this.platforms);
  }

  private createControls(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) {
      throw new Error("Keyboard input is required to play.");
    }

    this.cursors = keyboard.createCursorKeys();
    this.leftKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.rightKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    this.jumpKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W);
  }

  private platforms!: Phaser.Physics.Arcade.StaticGroup;

  private createPlatforms(): void {
    this.platforms = this.physics.add.staticGroup();
    this.addPlatform(LEVEL_WIDTH / 2, GROUND_TOP + 40, LEVEL_WIDTH, 80, "ground");
    this.addPlatform(430, 375, 180);
    this.addPlatform(720, 300, 160);
    this.addPlatform(1010, 390, 220);
    this.addPlatform(1370, 330, 190);
    this.addPlatform(1700, 265, 170);
    this.addPlatform(2040, 365, 240);
    this.addPlatform(2380, 300, 180);
  }

  private addPlatform(
    x: number,
    y: number,
    width: number,
    height = 20,
    texture = "snow-platform",
  ): void {
    const platform = this.platforms.create(x, y, texture) as Phaser.Physics.Arcade.Sprite;
    platform.setScale(width / 64, height / (texture === "ground" ? 80 : 20));
    platform.refreshBody();
    platform.setDepth(2);
  }

  private createBackdrop(): void {
    const backdrop = this.add.graphics().setDepth(-2);
    backdrop.fillStyle(0x9bd5ed, 1);
    backdrop.fillRect(0, 0, LEVEL_WIDTH, VIEW_HEIGHT);
    backdrop.fillStyle(0xc8e9f4, 1);
    for (let x = -160; x < LEVEL_WIDTH + 320; x += 320) {
      backdrop.fillTriangle(x, 430, x + 170, 260, x + 360, 430);
      backdrop.fillStyle(0xf2fbff, 1);
      backdrop.fillTriangle(x + 120, 310, x + 170, 260, x + 230, 315);
      backdrop.fillStyle(0xc8e9f4, 1);
    }

    const flakes = this.add.graphics().setDepth(-1);
    flakes.fillStyle(0xffffff, 0.75);
    for (let index = 0; index < 110; index += 1) {
      const x = (index * 197 + 41) % LEVEL_WIDTH;
      const y = (index * 83 + 17) % 440;
      flakes.fillRect(x, y, index % 4 === 0 ? 3 : 2, index % 4 === 0 ? 3 : 2);
    }
  }

  private createTextures(): void {
    const elf = this.make.graphics({ x: 0, y: 0 });
    elf.fillStyle(0x643a2b);
    elf.fillRect(6, 32, 9, 6);
    elf.fillRect(19, 32, 9, 6);
    elf.fillStyle(0x247755);
    elf.fillRect(5, 17, 22, 17);
    elf.fillRect(1, 21, 6, 11);
    elf.fillRect(25, 21, 6, 11);
    elf.fillStyle(0xffd34f);
    elf.fillRect(14, 23, 5, 6);
    elf.fillStyle(0xf2b27d);
    elf.fillRect(8, 7, 17, 13);
    elf.fillRect(3, 10, 5, 6);
    elf.fillRect(25, 10, 5, 6);
    elf.fillStyle(0x302a31);
    elf.fillRect(20, 11, 2, 3);
    elf.fillStyle(0xb72d42);
    elf.fillRect(5, 6, 22, 4);
    elf.fillRect(10, 1, 14, 6);
    elf.fillRect(15, 0, 7, 3);
    elf.fillStyle(0xfff0cf);
    elf.fillRect(18, 0, 4, 3);
    elf.generateTexture("elf", 32, 40);
    elf.destroy();

    const snow = this.make.graphics({ x: 0, y: 0 });
    snow.fillStyle(0x75554b);
    snow.fillRect(0, 0, 64, 20);
    snow.fillStyle(0x8c6655);
    snow.fillRect(0, 8, 64, 12);
    snow.fillStyle(0xf4fbff);
    snow.fillRect(0, 0, 64, 8);
    snow.fillStyle(0xd8eff8);
    snow.fillRect(0, 6, 64, 2);
    snow.generateTexture("snow-platform", 64, 20);
    snow.destroy();

    const ground = this.make.graphics({ x: 0, y: 0 });
    ground.fillStyle(0x8c6655);
    ground.fillRect(0, 0, 64, 80);
    ground.fillStyle(0xf4fbff);
    ground.fillRect(0, 0, 64, 8);
    ground.fillStyle(0x75554b);
    ground.fillRect(0, 18, 64, 5);
    ground.generateTexture("ground", 64, 80);
    ground.destroy();
  }
}
