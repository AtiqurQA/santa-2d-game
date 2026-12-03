import Phaser from "phaser";
import { audio } from "../audio";
import { createBackdrop, painterlyTextureKey, type Backdrop } from "../backdrop";
import { GROUND_DEPTH, GROUND_TOP, VIEW_HEIGHT, VIEW_WIDTH } from "../config";
import { onKey } from "../input";
import { LEVELS, type Theme } from "../levels";
import { GIFT_KEYS, REINDEER_FRAMES, createTextures } from "../textures";

/**
 * The ending uses its own dedicated painterly backdrop — a warm Christmas-Eve
 * village — rather than the final level's icy Snow King palette, so the sleigh
 * flies across a celebratory sky. Falls through to the pixel path if the
 * painterly PNG isn't loaded for some reason.
 */
// Relative (no leading "/") so it resolves inside the GitHub Pages subfolder.
const ENDING_BACKDROP_URL = "backdrops/ending-painterly.png";
const ENDING_THEME: Theme = {
  ...LEVELS[LEVELS.length - 1].theme,
  // Warmer procedural fallback (deep twilight → warm pink) so even without the
  // PNG the mood is celebratory rather than boss-fight.
  skyTop: "#1a2b52",
  skyBottom: "#f0b9a8",
  stars: true,
  aurora: false,
  mountainTint: 0xb8c9d9,
  treeTint: 0x3f5e6f,
  painterlyBackdrop: ENDING_BACKDROP_URL,
};

const FLIGHT_MS = 7000;
const TEXT_STYLE = {
  fontFamily: "Arial, Helvetica, sans-serif",
  color: "#fff3d4",
  stroke: "#0b2637",
  align: "center",
  fontStyle: "bold",
};

/** Cutscene after the last level: the elf rides Santa's sleigh across the night sky. */
export class EndingScene extends Phaser.Scene {
  private backdrop!: Backdrop;
  private scroll = 0;
  private leaving = false;
  private startedAt = 0;

  constructor() {
    super("Ending");
  }

  preload(): void {
    // Dedicated painterly backdrop for the ending cutscene (Christmas Eve
    // village). Phaser's loader is idempotent.
    const key = painterlyTextureKey(ENDING_BACKDROP_URL);
    if (!this.textures.exists(key)) this.load.image(key, ENDING_BACKDROP_URL);
  }

  create(): void {
    createTextures(this);
    this.leaving = false;
    this.scroll = 0;
    this.startedAt = this.time.now;
    this.backdrop = createBackdrop(this, ENDING_THEME);
    this.cameras.main.fadeIn(500, 11, 29, 43);
    audio.play("jingle");

    this.createVillage();
    const team = this.createSleighTeam();
    this.fly(team);
    this.showCaptions();

    const keyboard = this.input.keyboard;
    if (keyboard) {
      for (const key of ["SPACE", "ENTER", "ESC"]) onKey(keyboard, key, () => this.continue());
    }
    this.input.on("pointerdown", () => this.continue());
    this.time.delayedCall(FLIGHT_MS + 1800, () => this.continue());
  }

  update(_time: number, delta: number): void {
    this.scroll += delta * 0.05;
    this.backdrop.update(this.scroll, delta);
  }

  private createVillage(): void {
    this.add.tileSprite(0, GROUND_TOP, VIEW_WIDTH, GROUND_DEPTH, "ground").setOrigin(0).setDepth(2);
    const row = ["house", "tree-lights", "house", "candy", "house", "tree-lights", "house", "lamp", "house"];
    row.forEach((key, index) => {
      this.add.image(60 + index * 108, GROUND_TOP + 2, key).setOrigin(0.5, 1).setDepth(-5);
    });
  }

  private createSleighTeam(): Phaser.GameObjects.Container {
    if (!this.anims.exists("reindeer-gallop")) {
      this.anims.create({
        key: "reindeer-gallop",
        frames: REINDEER_FRAMES.map((key) => ({ key })),
        frameRate: 6,
        repeat: -1,
      });
    }

    const reins = this.add.graphics();
    reins.lineStyle(1, 0xffd34f, 1);
    reins.lineBetween(52, -48, 118, -38);
    reins.lineBetween(52, -48, 168, -38);

    const reindeer = [118, 168].map((x, index) =>
      this.add
        .sprite(x, -26, REINDEER_FRAMES[0])
        .setOrigin(0.5, 1)
        .play({ key: "reindeer-gallop", startFrame: index }),
    );
    const elf = this.add.sprite(30, -36, "elf-jump").setOrigin(0.5, 1);
    const sleigh = this.add.image(0, 0, "sleigh").setOrigin(0.5, 1);

    // Wave from the sleigh
    this.tweens.add({ targets: elf, angle: { from: -6, to: 6 }, duration: 380, yoyo: true, repeat: -1 });

    return this.add.container(-280, GROUND_TOP, [reins, ...reindeer, elf, sleigh]).setDepth(10);
  }

  private fly(team: Phaser.GameObjects.Container): void {
    const sparkles = this.add.particles(0, 0, "sparkle", {
      follow: team,
      followOffset: { x: -60, y: -20 },
      speed: { min: 5, max: 30 },
      lifespan: 1100,
      scale: { start: 0.9, end: 0 },
      alpha: { start: 1, end: 0 },
      frequency: 35,
    });
    sparkles.setDepth(9);

    // Rises from the left, crosses in front of the moon, exits top right.
    const path = { t: 0 };
    let previous = { x: team.x, y: team.y };
    this.tweens.add({
      targets: path,
      t: 1,
      duration: FLIGHT_MS,
      ease: "Sine.inOut",
      onUpdate: () => {
        const x = -280 + path.t * 1500;
        const y = GROUND_TOP - 360 * Math.sin(path.t * Math.PI * 0.95) - path.t * 80;
        const angle = Phaser.Math.RadToDeg(Math.atan2(y - previous.y, Math.max(1, x - previous.x)));
        team.setPosition(x, y).setAngle(Phaser.Math.Clamp(angle * 0.5, -14, 14));
        previous = { x, y };
      },
    });

    // Drop presents over the rooftops on the way up.
    let dropped = 0;
    this.time.addEvent({
      delay: 420,
      repeat: 9,
      startAt: -600,
      callback: () => {
        if (team.x < 40 || team.x > VIEW_WIDTH - 80) return;
        const gift = this.add
          .image(team.x - 20, team.y - 40, GIFT_KEYS[dropped % GIFT_KEYS.length])
          .setDepth(8)
          .setScale(1.2);
        dropped += 1;
        this.tweens.add({
          targets: gift,
          y: GROUND_TOP - 50 - (dropped % 3) * 10,
          angle: 180,
          duration: 1000,
          ease: "Quad.in",
          onComplete: () => {
            this.tweens.add({ targets: gift, alpha: 0, scale: 1.8, duration: 250, onComplete: () => gift.destroy() });
          },
        });
      },
    });
  }

  private showCaptions(): void {
    this.add
      .graphics()
      .fillStyle(0x102e3e, 0.78)
      .fillRoundedRect(112, VIEW_HEIGHT / 2 - 46, VIEW_WIDTH - 224, 142, 22)
      .lineStyle(2, 0x8dd9c3, 0.72)
      .strokeRoundedRect(112, VIEW_HEIGHT / 2 - 46, VIEW_WIDTH - 224, 142, 22)
      .setDepth(19);
    const caption = (y: number, text: string, size: number, delay: number) => {
      const object = this.add
        .text(VIEW_WIDTH / 2, y, text, { ...TEXT_STYLE, fontSize: `${size}px`, strokeThickness: size / 10 })
        .setOrigin(0.5)
        .setDepth(20)
        .setShadow(0, 3, "#06121d", 6, false, true)
        .setAlpha(0);
      this.tweens.add({ targets: object, alpha: 1, y: y - 10, duration: 700, delay, ease: "Cubic.out" });
      return object;
    };
    caption(VIEW_HEIGHT / 2 + 20, "CHRISTMAS IS SAVED!", 46, 1200);
    caption(VIEW_HEIGHT / 2 + 70, "Every present delivered, thanks to one brave elf.", 17, 2600);
    const prompt = caption(VIEW_HEIGHT - 24, "SPACE or tap to see your results", 14, 4200);
    this.time.delayedCall(4900, () =>
      this.tweens.add({ targets: prompt, alpha: 0.3, duration: 600, yoyo: true, repeat: -1 }),
    );
  }

  private continue(): void {
    if (this.leaving || this.time.now - this.startedAt < 900) return;
    this.leaving = true;
    this.cameras.main.fadeOut(400, 11, 29, 43);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () =>
      this.scene.start("Results", { completed: true }),
    );
  }
}
