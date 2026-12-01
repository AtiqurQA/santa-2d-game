import Phaser from "phaser";
import { audio } from "../audio";
import { createBackdrop, type Backdrop } from "../backdrop";
import {
  ACCELERATION,
  BOOST,
  BRAKE,
  COYOTE_TIME,
  GROUND_DEPTH,
  GROUND_TOP,
  JUMP_BUFFER,
  JUMP_CUT,
  JUMP_SPEED,
  VIEW_HEIGHT,
  VIEW_WIDTH,
} from "../config";
import { LEVELS, buildLevel, type BuiltLevel, type LevelDef } from "../levels";
import { ELF_RUN_FRAMES, GIFT_KEYS, createTextures } from "../textures";

type State = "intro" | "running" | "dead" | "finished";

const HUD_STYLE: Phaser.Types.GameObjects.Text.TextStyle = {
  fontFamily: "monospace",
  fontSize: "16px",
  color: "#fff8dc",
  stroke: "#31566a",
  strokeThickness: 4,
};

export const RESULTS_KEY = "results";

export class LevelScene extends Phaser.Scene {
  private levelIndex = 0;
  private def!: LevelDef;
  private layout!: BuiltLevel;
  private state: State = "intro";

  /** Invisible physics body; `elf` is the sprite drawn on top so it can squash freely. */
  private player!: Phaser.Physics.Arcade.Sprite;
  private elf!: Phaser.GameObjects.Sprite;
  private snowmen!: Phaser.Physics.Arcade.Group;
  private backdrop!: Backdrop;
  private landDust!: Phaser.GameObjects.Particles.ParticleEmitter;
  private trail!: Phaser.GameObjects.Particles.ParticleEmitter;
  private sparkle!: Phaser.GameObjects.Particles.ParticleEmitter;

  private keys!: {
    left: Phaser.Input.Keyboard.Key[];
    right: Phaser.Input.Keyboard.Key[];
    jump: Phaser.Input.Keyboard.Key[];
  };
  private pointerHeld = false;

  private giftText!: Phaser.GameObjects.Text;
  private musicText!: Phaser.GameObjects.Text;
  private progressFill!: Phaser.GameObjects.Rectangle;

  private gifts = 0;
  private coyote = 0;
  private jumpBuffer = 0;
  private rising = false;
  private wasGrounded = true;
  private panelOpen = false;
  private knockbackTime = 0;
  private invulnerability = 0;

  constructor() {
    super("Level");
  }

  init(data: { level?: number }): void {
    this.levelIndex = Phaser.Math.Clamp(data.level ?? 0, 0, LEVELS.length - 1);
    this.def = LEVELS[this.levelIndex];
    this.layout = buildLevel(this.def);
    this.state = "intro";
    this.gifts = 0;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.rising = false;
    this.wasGrounded = true;
    this.panelOpen = false;
    this.pointerHeld = false;
    this.knockbackTime = 0;
    this.invulnerability = 0;
  }

  create(): void {
    createTextures(this);
    this.createAnimations();
    this.backdrop = createBackdrop(this, this.def.theme);
    this.createWorld();
    this.createPlayer();
    this.createEffects();
    this.createInput();
    this.createHud();

    const { width } = this.layout;
    this.physics.world.setBounds(0, 0, width, VIEW_HEIGHT + 200);
    this.physics.world.setBoundsCollision(true, true, false, false);
    const camera = this.cameras.main;
    camera.setBounds(0, 0, width, VIEW_HEIGHT);
    camera.startFollow(this.player, true, 0.12, 0.1, -220, 0);
    camera.fadeIn(350, 11, 29, 43);

    audio.play(this.def.song);
    this.playIntro();
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const grounded = body.blocked.down || body.touching.down;
    this.knockbackTime = Math.max(0, this.knockbackTime - dt);
    this.invulnerability = Math.max(0, this.invulnerability - dt);
    this.updateSnowmen();

    if (this.state === "running") {
      this.updateMovement(dt, body, grounded);
      if (this.player.y > VIEW_HEIGHT + 60) this.die(false);
      if (this.player.x >= this.layout.goalX - 40) this.finish();
    } else if (this.state === "finished" || this.state === "intro") {
      body.setVelocityX(body.velocity.x * Math.exp(-dt * 6));
    }

    if (this.state !== "dead") this.updateElfVisual(body, grounded);

    if (grounded && !this.wasGrounded && this.state !== "dead") this.onLand();
    this.wasGrounded = grounded;

    this.backdrop.update(this.cameras.main.scrollX, delta);
    const progress = Phaser.Math.Clamp(this.player.x / this.layout.goalX, 0, 1);
    this.progressFill.width = 196 * progress;

    if (this.panelOpen && this.keys.jump.some((key) => Phaser.Input.Keyboard.JustDown(key))) {
      this.advance();
    }
  }

  // ---------------------------------------------------------------- movement

  private updateMovement(dt: number, body: Phaser.Physics.Arcade.Body, grounded: boolean): void {
    const isDown = (keys: Phaser.Input.Keyboard.Key[]) => keys.some((key) => key.isDown);
    const jumpHeld = isDown(this.keys.jump) || this.pointerHeld;
    if (this.keys.jump.some((key) => Phaser.Input.Keyboard.JustDown(key))) {
      this.jumpBuffer = JUMP_BUFFER;
    }

    // Constant run: ease toward the level's speed, faster or slower if steering.
    const left = isDown(this.keys.left);
    const right = isDown(this.keys.right);
    const multiplier = left === right ? 1 : right ? BOOST : BRAKE;
    const target = this.def.runSpeed * multiplier;
    const blend = 1 - Math.exp(-ACCELERATION * dt);
    if (this.knockbackTime === 0) {
      body.setVelocityX(Phaser.Math.Linear(body.velocity.x, target, blend));
    }

    this.coyote = grounded ? COYOTE_TIME : this.coyote - dt;
    this.jumpBuffer -= dt;

    if (this.jumpBuffer > 0 && this.coyote > 0) {
      body.setVelocityY(-JUMP_SPEED);
      this.jumpBuffer = 0;
      this.coyote = 0;
      this.rising = true;
      audio.sfx("jump");
      this.squash(0.78, 1.22);
    }

    // Letting go early gives a shorter hop.
    if (this.rising && (!jumpHeld || body.velocity.y >= 0)) {
      if (body.velocity.y < 0) body.setVelocityY(body.velocity.y * JUMP_CUT);
      this.rising = false;
    }
  }

  private updateElfVisual(body: Phaser.Physics.Arcade.Body, grounded: boolean): void {
    const speed = Math.abs(body.velocity.x);
    if (!grounded) {
      this.elf.anims.stop();
      this.elf.setTexture("elf-jump");
      this.elf.setAngle(Phaser.Math.Clamp(body.velocity.y / 60, -8, 10));
    } else if (speed > 30) {
      this.elf.play("elf-run", true);
      this.elf.anims.timeScale = Phaser.Math.Clamp(speed / this.def.runSpeed, 0.5, 1.5);
      this.elf.setAngle(0);
    } else {
      this.elf.anims.stop();
      this.elf.setTexture("elf-idle");
      this.elf.setAngle(0);
    }
    this.trail.emitting = grounded && speed > 120;
    this.elf.setAlpha(
      this.invulnerability > 0 && Math.floor(this.invulnerability * 12) % 2 === 0 ? 0.45 : 1,
    );
  }

  private updateSnowmen(): void {
    for (const child of this.snowmen.getChildren()) {
      const snowman = child as Phaser.Physics.Arcade.Sprite;
      const body = snowman.body as Phaser.Physics.Arcade.Body;
      const previousDirection = snowman.getData("direction") as number;
      let direction = previousDirection;

      if (body.blocked.left || snowman.x <= (snowman.getData("left") as number)) direction = 1;
      else if (body.blocked.right || snowman.x >= (snowman.getData("right") as number)) direction = -1;

      snowman.setData("direction", direction);
      snowman.setVelocityX(direction * 55);
      snowman.setFlipX(direction < 0);
    }
  }

  /** Keeps the drawn elf glued to the physics body after the physics step. */
  private syncElf = (): void => {
    const body = this.player.body as Phaser.Physics.Arcade.Body | null;
    if (body) this.elf.setPosition(body.center.x, body.bottom + 1);
  };

  private onLand(): void {
    this.squash(1.25, 0.78);
    this.landDust.explode(8, this.elf.x, this.elf.y);
  }

  private squash(scaleX: number, scaleY: number): void {
    this.tweens.killTweensOf(this.elf);
    this.elf.setScale(scaleX, scaleY);
    this.tweens.add({ targets: this.elf, scaleX: 1, scaleY: 1, duration: 180, ease: "Back.out" });
  }

  // ------------------------------------------------------------------ events

  private collectGift(gift: Phaser.Physics.Arcade.Sprite): void {
    const body = gift.body as Phaser.Physics.Arcade.StaticBody;
    if (!body.enable || this.state === "dead") return;
    body.enable = false;
    this.gifts += 1;
    this.giftText.setText(`${this.gifts} / ${this.layout.gifts.length}`);
    this.tweens.add({ targets: this.giftText, scale: { from: 1.35, to: 1 }, duration: 200, ease: "Back.out" });
    this.sparkle.explode(10, gift.x, gift.y);
    audio.sfx("gift");
    this.tweens.killTweensOf(gift);
    this.tweens.add({
      targets: gift,
      y: gift.y - 40,
      scale: 1.5,
      alpha: 0,
      duration: 320,
      ease: "Cubic.out",
      onComplete: () => gift.destroy(),
    });
  }

  private die(hitSpikes: boolean): void {
    if (this.state !== "running") return;
    this.state = "dead";
    this.knockbackTime = 0;
    this.invulnerability = 0;
    audio.sfx("hurt");
    this.cameras.main.stopFollow();
    this.cameras.main.shake(220, 0.008);
    this.trail.emitting = false;
    this.elf.setAlpha(1).setTint(0xff8080).setTexture("elf-jump");
    this.elf.anims.stop();

    if (hitSpikes) {
      const body = this.player.body as Phaser.Physics.Arcade.Body;
      body.checkCollision.none = true;
      body.setVelocity(-140, -460);
      this.tweens.add({ targets: this.elf, angle: -200, duration: 900 });
    }

    this.banner("Oops! Try again", 0.9);
    this.time.delayedCall(1100, () => {
      this.cameras.main.fadeOut(250, 11, 29, 43);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () =>
        this.scene.restart({ level: this.levelIndex }),
      );
    });
  }

  private finish(): void {
    this.state = "finished";
    this.trail.emitting = false;
    audio.sfx("win");

    const results = (this.registry.get(RESULTS_KEY) as number[] | undefined) ?? [];
    results[this.levelIndex] = Math.max(results[this.levelIndex] ?? 0, this.gifts);
    this.registry.set(RESULTS_KEY, results);

    this.time.delayedCall(250, () => {
      (this.player.body as Phaser.Physics.Arcade.Body).setVelocityY(-420);
    });
    this.time.delayedCall(900, () => this.showPanel(results));
  }

  private showPanel(results: number[]): void {
    const total = this.layout.gifts.length;
    const ratio = this.gifts / total;
    const stars = ratio >= 1 ? 3 : ratio >= 0.75 ? 2 : ratio >= 0.4 ? 1 : 0;
    const lastLevel = this.levelIndex === LEVELS.length - 1;

    const lines = [`Gifts collected: ${this.gifts} / ${total}`];
    let title = "Level complete!";
    let prompt = "SPACE  next level";
    if (lastLevel) {
      const available = LEVELS.reduce((sum, level) => sum + buildLevel(level).gifts.length, 0);
      const collected = LEVELS.reduce((sum, _level, index) => sum + (results[index] ?? 0), 0);
      title = "Christmas is saved!";
      lines.push(`All levels: ${collected} / ${available} gifts`);
      prompt = "SPACE  play again";
    }

    const depth = 40;
    const cx = VIEW_WIDTH / 2;
    const cy = VIEW_HEIGHT / 2 - 10;
    this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0x0b1d2b, 0.45).setOrigin(0).setScrollFactor(0).setDepth(depth);
    const card = this.add.container(cx, cy).setScrollFactor(0).setDepth(depth + 1);
    const text = (y: number, value: string, size: number, color: string) =>
      this.add
        .text(0, y, value, { fontFamily: "monospace", fontSize: `${size}px`, color, align: "center" })
        .setOrigin(0.5);
    card.add([
      this.add.rectangle(0, 0, 470, 250, 0xfff5d9).setStrokeStyle(5, 0xb6534b),
      text(-82, title, 30, "#b6534b").setFontStyle("bold"),
      text(-30, "★".repeat(stars) + "☆".repeat(3 - stars), 34, "#e0a521"),
      ...lines.map((line, index) => text(20 + index * 26, line, 17, "#274c5b")),
      text(92, prompt, 16, "#31566a"),
    ]);
    card.setScale(0.7).setAlpha(0);
    this.tweens.add({ targets: card, scale: 1, alpha: 1, duration: 320, ease: "Back.out" });
    this.time.delayedCall(350, () => {
      this.panelOpen = true;
    });
  }

  private advance(): void {
    this.panelOpen = false;
    const next = this.levelIndex + 1;
    if (next >= LEVELS.length) this.registry.set(RESULTS_KEY, []);
    this.cameras.main.fadeOut(300, 11, 29, 43);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () =>
      this.scene.start("Level", { level: next % LEVELS.length }),
    );
  }

  // ------------------------------------------------------------------- setup

  private createAnimations(): void {
    if (this.anims.exists("elf-run")) return;
    this.anims.create({
      key: "elf-run",
      frames: ELF_RUN_FRAMES.map((key) => ({ key })),
      frameRate: 12,
      repeat: -1,
    });
  }

  private createWorld(): void {
    const { layout } = this;

    this.add
      .rectangle(0, GROUND_TOP, layout.width, VIEW_HEIGHT - GROUND_TOP + 200, this.def.theme.pitColor)
      .setOrigin(0)
      .setDepth(-17);

    for (const { x, key } of layout.decor) {
      this.add.image(x, GROUND_TOP + 2, key).setOrigin(0.5, 1).setDepth(-5);
    }

    const solids: Phaser.GameObjects.TileSprite[] = [];
    for (const segment of layout.ground) {
      const ground = this.add
        .tileSprite(segment.x, GROUND_TOP, segment.w, GROUND_DEPTH, "ground")
        .setOrigin(0)
        .setDepth(2);
      ground.tilePositionX = segment.x;
      this.physics.add.existing(ground, true);
      solids.push(ground);
    }

    for (const platform of layout.platforms) {
      const tile = this.add.tileSprite(platform.x, platform.y, platform.w, 20, "snow-platform").setOrigin(0).setDepth(2);
      this.physics.add.existing(tile, true);
      // One-way: jump up through from below, land on top.
      const body = tile.body as Phaser.Physics.Arcade.StaticBody;
      body.checkCollision.down = false;
      body.checkCollision.left = false;
      body.checkCollision.right = false;
      solids.push(tile);
    }
    this.solids = solids;

    this.snowmen = this.physics.add.group();
    for (const spawn of layout.snowmen) {
      const snowman = this.snowmen.create(spawn.x, GROUND_TOP - 28, "snowman") as Phaser.Physics.Arcade.Sprite;
      snowman.setSize(26, 44).setOffset(9, 14);
      snowman.setCollideWorldBounds(true).setDepth(5);
      snowman.setData("left", spawn.left);
      snowman.setData("right", spawn.right);
      snowman.setData("direction", 1);
      snowman.setVelocityX(55);
    }
    this.physics.add.collider(this.snowmen, this.solids);

    this.spikes = this.physics.add.staticGroup();
    for (const x of layout.spikes) {
      const spike = this.spikes.create(x + 16, GROUND_TOP - 12, "spike") as Phaser.Physics.Arcade.Sprite;
      spike.setDepth(3);
      (spike.body as Phaser.Physics.Arcade.StaticBody).setSize(24, 14);
    }

    this.giftGroup = this.physics.add.staticGroup();
    layout.gifts.forEach(({ x, y }, index) => {
      const gift = this.giftGroup.create(x, y, GIFT_KEYS[index % GIFT_KEYS.length]) as Phaser.Physics.Arcade.Sprite;
      gift.setDepth(4);
      this.tweens.add({
        targets: gift,
        y: y - 5,
        duration: 650 + (index % 3) * 90,
        yoyo: true,
        repeat: -1,
        ease: "Sine.inOut",
        delay: (index * 70) % 600,
      });
    });

    this.add.image(layout.goalX + 40, GROUND_TOP + 2, "sleigh").setOrigin(0.5, 1).setDepth(1);
    this.add
      .text(layout.goalX + 40, GROUND_TOP - 104, "SANTA'S SLEIGH", { ...HUD_STYLE, fontSize: "13px" })
      .setOrigin(0.5)
      .setDepth(1);
  }

  private solids: Phaser.GameObjects.TileSprite[] = [];
  private spikes!: Phaser.Physics.Arcade.StaticGroup;
  private giftGroup!: Phaser.Physics.Arcade.StaticGroup;

  private createPlayer(): void {
    this.player = this.physics.add.sprite(140, GROUND_TOP - 30, "elf-idle").setVisible(false);
    this.player.setSize(18, 33).setOffset(7, 6);
    this.player.setCollideWorldBounds(true);

    this.elf = this.add.sprite(140, GROUND_TOP, "elf-idle").setOrigin(0.5, 1).setDepth(6);
    this.events.on("postupdate", this.syncElf);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off("postupdate", this.syncElf));

    this.physics.add.collider(this.player, this.solids);
    this.physics.add.overlap(this.player, this.giftGroup, (_player, gift) =>
      this.collectGift(gift as Phaser.Physics.Arcade.Sprite),
    );
    this.physics.add.overlap(this.player, this.spikes, () => this.die(true));
    this.physics.add.overlap(this.player, this.snowmen, (_player, snowman) =>
      this.hitSnowman(snowman as Phaser.Physics.Arcade.Sprite),
    );
  }

  private hitSnowman(snowman: Phaser.Physics.Arcade.Sprite): void {
    if (this.state !== "running" || this.invulnerability > 0) return;

    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const direction = Math.sign(this.player.x - snowman.x) || -1;
    this.knockbackTime = 0.28;
    this.invulnerability = 1;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.rising = false;
    body.setVelocity(direction * 300, -360);
    audio.sfx("hurt");
  }

  private createEffects(): void {
    this.landDust = this.add.particles(0, 0, "dust", {
      speed: { min: 30, max: 90 },
      angle: { min: 190, max: 350 },
      lifespan: 380,
      scale: { start: 1, end: 0 },
      alpha: { start: 0.9, end: 0 },
      gravityY: 250,
      emitting: false,
    });
    this.landDust.setDepth(7);

    this.trail = this.add.particles(0, 0, "dust", {
      speedX: { min: -90, max: -30 },
      speedY: { min: -50, max: -10 },
      lifespan: 300,
      scale: { start: 0.8, end: 0 },
      alpha: { start: 0.7, end: 0 },
      gravityY: 200,
      frequency: 70,
      follow: this.elf,
      followOffset: { x: -6, y: -2 },
      emitting: false,
    });
    this.trail.setDepth(5);

    this.sparkle = this.add.particles(0, 0, "sparkle", {
      speed: { min: 60, max: 170 },
      lifespan: 450,
      scale: { start: 1, end: 0 },
      rotate: { min: 0, max: 180 },
      gravityY: 120,
      emitting: false,
    });
    this.sparkle.setDepth(8);
  }

  private createInput(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) throw new Error("Keyboard input is required to play.");
    const K = Phaser.Input.Keyboard.KeyCodes;
    const add = (...codes: number[]) => codes.map((code) => keyboard.addKey(code));
    this.keys = {
      left: add(K.LEFT, K.A),
      right: add(K.RIGHT, K.D),
      jump: add(K.SPACE, K.UP, K.W),
    };

    keyboard.on("keydown-M", () => this.musicText.setText(this.musicLabel(audio.toggleMusic())));
    keyboard.on("keydown-R", () => {
      if (this.state === "running" || this.state === "dead") this.scene.restart({ level: this.levelIndex });
    });
    keyboard.on("keydown-ESC", () => this.scene.start("Title"));

    // Tap or click to jump; hold for a higher jump.
    this.input.on("pointerdown", () => {
      this.pointerHeld = true;
      if (this.panelOpen) this.advance();
      else this.jumpBuffer = JUMP_BUFFER;
    });
    this.input.on("pointerup", () => {
      this.pointerHeld = false;
    });
  }

  private musicLabel(on: boolean): string {
    return on ? "♪ ON  [M]" : "♪ OFF [M]";
  }

  private createHud(): void {
    const hud = (object: Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth) =>
      object.setScrollFactor(0).setDepth(20);

    hud(this.add.image(30, 30, "gift-0").setScale(1.2));
    this.giftText = this.add.text(50, 30, `0 / ${this.layout.gifts.length}`, HUD_STYLE).setOrigin(0, 0.5);
    hud(this.giftText);

    hud(
      this.add
        .text(VIEW_WIDTH / 2, 24, `LEVEL ${this.levelIndex + 1} · ${this.def.name.toUpperCase()}`, HUD_STYLE)
        .setOrigin(0.5),
    );
    hud(this.add.rectangle(VIEW_WIDTH / 2, 48, 200, 8, 0x31566a).setStrokeStyle(2, 0xfff8dc));
    this.progressFill = this.add.rectangle(VIEW_WIDTH / 2 - 98, 48, 0, 4, 0xffd34f).setOrigin(0, 0.5);
    hud(this.progressFill);

    this.musicText = this.add
      .text(VIEW_WIDTH - 20, 30, this.musicLabel(audio.isMusicOn), { ...HUD_STYLE, fontSize: "13px" })
      .setOrigin(1, 0.5);
    hud(this.musicText);
  }

  private banner(message: string, holdSeconds: number): void {
    const text = this.add
      .text(VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 60, message, {
        ...HUD_STYLE,
        fontSize: "40px",
        strokeThickness: 8,
        stroke: "#b6534b",
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(25)
      .setScale(0.6)
      .setAlpha(0);
    this.tweens.chain({
      targets: text,
      tweens: [
        { scale: 1, alpha: 1, duration: 220, ease: "Back.out" },
        { alpha: 0, y: text.y - 30, duration: 250, delay: holdSeconds * 1000 },
      ],
      onComplete: () => text.destroy(),
    });
  }

  private playIntro(): void {
    this.banner(this.def.name, 0.7);
    this.time.delayedCall(1100, () => {
      this.banner("GO!", 0.25);
      audio.sfx("go");
      this.state = "running";
    });
  }
}
