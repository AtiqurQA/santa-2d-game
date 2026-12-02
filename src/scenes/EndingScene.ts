import Phaser from "phaser";
import { audio } from "../audio";
import { createBackdrop, type Backdrop } from "../backdrop";
import { GROUND_DEPTH, GROUND_TOP, VIEW_HEIGHT, VIEW_WIDTH } from "../config";
import { onKey } from "../input";
import { LEVELS } from "../levels";
import { ELF_RUN_FRAMES, GIFT_KEYS, createTextures } from "../textures";
import { startRun } from "./LevelScene";

const STYLE: Phaser.Types.GameObjects.Text.TextStyle = {
  fontFamily: "monospace",
  color: "#fff8dc",
  stroke: "#31566a",
  strokeThickness: 5,
};

export class EndingScene extends Phaser.Scene {
  private backdrop!: Backdrop;
  private ground!: Phaser.GameObjects.TileSprite;
  private scroll = 0;
  private cutscenePlaying = true;
  private cardShown = false;
  private showCard!: () => void;

  constructor() {
    super("Ending");
  }

  create(data: { collected: number; available: number }): void {
    createTextures(this);
    this.cutscenePlaying = true;
    this.cardShown = false;

    const theme = LEVELS[LEVELS.length - 1].theme;
    this.backdrop = createBackdrop(this, theme);
    this.ground = this.add.tileSprite(0, GROUND_TOP, VIEW_WIDTH, GROUND_DEPTH, "ground").setOrigin(0).setDepth(2);

    if (!this.anims.exists("elf-run")) {
      this.anims.create({ key: "elf-run", frames: ELF_RUN_FRAMES.map((key) => ({ key })), frameRate: 12, repeat: -1 });
    }

    this.cameras.main.fadeIn(350, 11, 29, 43);
    audio.play("jingle");
    audio.sfx("win");

    this.showCard = () => this.showResultsCard(data.collected, data.available);
    this.playCutscene();
    this.createInput();
  }

  update(_time: number, delta: number): void {
    this.scroll += delta * 0.18;
    this.ground.tilePositionX = this.scroll;
    this.backdrop.update(this.scroll, delta);
  }

  // --------------------------------------------------------------- cutscene

  private playCutscene(): void {
    const sleighY = GROUND_TOP - 160;
    const sleigh = this.add.image(0, 0, "sleigh").setScale(1.4);
    const elf = this.add.sprite(-70, 6, "elf-idle").setScale(1.6).play("elf-run");
    const rig = this.add.container(-200, sleighY, [sleigh, elf]).setDepth(10);

    const trail = this.add.particles(0, 0, "sparkle", {
      speed: { min: 20, max: 60 },
      lifespan: 500,
      scale: { start: 0.9, end: 0 },
      rotate: { min: 0, max: 180 },
      gravityY: 60,
      frequency: 45,
      follow: rig,
      followOffset: { x: -70, y: 20 },
    });
    trail.setDepth(9);

    this.tweens.add({
      targets: rig,
      x: VIEW_WIDTH + 200,
      duration: 4200,
      ease: "Sine.inOut",
    });
    this.tweens.add({
      targets: rig,
      y: sleighY - 30,
      duration: 2100,
      yoyo: true,
      repeat: -1,
      ease: "Sine.inOut",
    });

    this.time.delayedCall(900, () => this.banner("MERRY CHRISTMAS!", 1.4));
    this.time.delayedCall(1700, () => this.banner("You saved Christmas!", 1.2, -10, 24));

    this.time.delayedCall(3600, () => {
      trail.stop();
      this.finishCutscene();
    });
  }

  private banner(message: string, holdSeconds: number, yOffset = -60, fontSize = 40): void {
    const text = this.add
      .text(VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + yOffset, message, {
        ...STYLE,
        fontSize: `${fontSize}px`,
        strokeThickness: fontSize > 30 ? 8 : 5,
        stroke: "#b6534b",
      })
      .setOrigin(0.5)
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

  /** Called either when the cutscene finishes naturally or is skipped. */
  private finishCutscene(): void {
    if (!this.cutscenePlaying) return;
    this.cutscenePlaying = false;
    this.showCard();
  }

  // ------------------------------------------------------------------ card

  private showResultsCard(collected: number, available: number): void {
    this.cardShown = true;
    const ratio = available > 0 ? collected / available : 0;
    const stars = ratio >= 1 ? 3 : ratio >= 0.75 ? 2 : ratio >= 0.4 ? 1 : 0;

    const depth = 40;
    this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0x0b1d2b, 0.45).setOrigin(0).setScrollFactor(0).setDepth(depth);
    const card = this.add.container(VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 10).setScrollFactor(0).setDepth(depth + 1);
    const text = (y: number, value: string, size: number, color: string) =>
      this.add
        .text(0, y, value, { fontFamily: "monospace", fontSize: `${size}px`, color, align: "center" })
        .setOrigin(0.5);
    card.add([
      this.add.rectangle(0, 0, 500, 250, 0xfff5d9).setStrokeStyle(5, 0xb6534b),
      text(-82, "Christmas is saved!", 30, "#b6534b").setFontStyle("bold"),
      text(-30, "★".repeat(stars) + "☆".repeat(3 - stars), 34, "#e0a521"),
      text(20, `Gifts delivered: ${collected} / ${available}`, 17, "#274c5b"),
      text(84, "SPACE  play again", 16, "#31566a"),
      text(106, "Esc  title screen", 13, "#6a8592"),
    ]);
    card.setScale(0.7).setAlpha(0);
    this.tweens.add({ targets: card, scale: 1, alpha: 1, duration: 320, ease: "Back.out" });

    GIFT_KEYS.forEach((key, index) => {
      const gift = this.add.image(140 + index * 60, VIEW_HEIGHT - 60, key).setScale(1.6).setDepth(depth + 1);
      this.tweens.add({ targets: gift, y: gift.y - 10, duration: 700 + index * 90, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    });
  }

  // ----------------------------------------------------------------- input

  private createInput(): void {
    const confirm = () => {
      if (this.cutscenePlaying) this.finishCutscene();
      else if (this.cardShown) this.playAgain();
    };
    const keyboard = this.input.keyboard;
    if (keyboard) {
      onKey(keyboard, "SPACE", confirm);
      onKey(keyboard, "ENTER", confirm);
      onKey(keyboard, "ESC", () => this.scene.start("Title"));
    }
    this.input.on("pointerdown", confirm);
  }

  private playAgain(): void {
    this.cardShown = false;
    startRun(this.registry);
    this.cameras.main.fadeOut(300, 11, 29, 43);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () =>
      this.scene.start("Level", { level: 0 }),
    );
  }
}
