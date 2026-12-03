import Phaser from "phaser";
import { audio } from "../audio";
import { createBackdrop, type Backdrop } from "../backdrop";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../config";
import { onKey } from "../input";
import { LEVELS } from "../levels";
import { summarizeRun, type RunSummary } from "../progress";
import { createTextures } from "../textures";
import { LIVES_KEY, RESULTS_KEY, startRun } from "./LevelScene";

interface ResultsData {
  completed?: boolean;
  /** Level the run ended on (for game over). */
  reached?: number;
}

const INK = "#e8f1ef";
const ACCENT = "#fff3d4";
const MUTED = "#aec4c4";
const GOLD = "#ffd166";
const FONT = "Arial, Helvetica, sans-serif";

const stars = (count: number) => "★".repeat(count) + "☆".repeat(3 - count);
const formatScore = (score: number) => score.toLocaleString("en-US");

/** End-of-run summary: stars and gifts for each level, plus the score. */
export class ResultsScene extends Phaser.Scene {
  private backdrop!: Backdrop;
  private scroll = 0;
  private summary!: RunSummary;
  private reached = 0;
  private ready = false;

  constructor() {
    super("Results");
  }

  init(data: ResultsData): void {
    const results = (this.registry.get(RESULTS_KEY) as (number | undefined)[] | undefined) ?? [];
    const lives = (this.registry.get(LIVES_KEY) as number | undefined) ?? 0;
    const completed = data.completed ?? false;
    this.summary = summarizeRun(results, lives, completed);
    this.reached = completed ? LEVELS.length : Phaser.Math.Clamp(data.reached ?? 0, 0, LEVELS.length - 1);
    this.ready = false;
    this.scroll = 0;
  }

  create(): void {
    createTextures(this);
    const theme = LEVELS[this.summary.completed ? 0 : this.reached].theme;
    this.backdrop = createBackdrop(this, theme);
    this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0x06121d, 0.48).setOrigin(0).setDepth(-10);
    this.cameras.main.fadeIn(400, 11, 29, 43);
    audio.play(this.summary.completed ? "jingle" : LEVELS[this.reached].song);

    this.add
      .text(VIEW_WIDTH / 2, 40, this.summary.completed ? "CHRISTMAS IS SAVED!" : "GAME OVER", {
        fontFamily: FONT,
        fontSize: "34px",
        fontStyle: "bold",
        color: ACCENT,
      })
      .setOrigin(0.5)
      .setDepth(20)
      .setShadow(0, 3, "#06121d", 8, false, true);

    this.createRunCard();

    this.add
      .text(VIEW_WIDTH / 2, VIEW_HEIGHT - 22, "SPACE or tap to play again  ·  ESC title screen", {
        fontFamily: FONT,
        fontSize: "14px",
        color: "#e5efeb",
      })
      .setOrigin(0.5)
      .setDepth(20);
    this.time.delayedCall(600, () => {
      this.ready = true;
    });

    const keyboard = this.input.keyboard;
    if (keyboard) {
      for (const key of ["SPACE", "ENTER"]) onKey(keyboard, key, () => this.playAgain());
      onKey(keyboard, "ESC", () => this.scene.start("Title"));
    }
    this.input.on("pointerdown", () => this.playAgain());
  }

  update(_time: number, delta: number): void {
    this.scroll += delta * 0.03;
    this.backdrop.update(this.scroll, delta);
  }

  private createRunCard(): void {
    const width = 540;
    const x = (VIEW_WIDTH - width) / 2;
    const y = 82;
    this.add
      .graphics()
      .fillStyle(0x102e3e, 0.96)
      .fillRoundedRect(x, y, width, 400, 22)
      .lineStyle(2, 0x8dd9c3, 0.7)
      .strokeRoundedRect(x, y, width, 400, 22)
      .setDepth(10);
    this.add.graphics().fillStyle(0xffd166, 1).fillRoundedRect(VIEW_WIDTH / 2 - 38, y + 14, 76, 5, 3).setDepth(11);
    const text = (tx: number, ty: number, value: string, size: number, color: string) =>
      this.add.text(tx, ty, value, { fontFamily: FONT, fontSize: `${size}px`, color }).setDepth(11);

    text(x + 24, y + 18, "YOUR RUN", 14, "#9cd6c2").setFontStyle("bold");

    // Rows shrink to fit, so the breakdown below always starts at the same place.
    const rowStep = Math.min(56, 180 / this.summary.levels.length);
    const compact = rowStep < 50;
    this.summary.levels.forEach((level, index) => {
      const rowY = y + (compact ? 50 : 56) + index * rowStep;
      text(x + 24, rowY, `${index + 1}. ${level.name}`, compact ? 15 : 16, INK);
      let detail: string;
      if (level.gifts !== null) detail = `${level.gifts} / ${level.total} gifts`;
      else if (index === this.reached) detail = "didn't finish";
      else detail = "not reached";
      text(x + 44, rowY + (compact ? 17 : 22), detail, compact ? 12 : 13, MUTED);

      const starText = text(
        x + width - 26,
        rowY + (compact ? 2 : 4),
        stars(level.stars),
        compact ? 22 : 26,
        level.gifts === null ? "#c9c2ad" : GOLD,
      )
        .setOrigin(1, 0)
        .setScale(0);
      this.tweens.add({
        targets: starText,
        scale: 1,
        duration: 320,
        delay: 400 + index * 300,
        ease: "Back.out",
        onStart: () => {
          if (level.stars > 0) audio.sfx("gift");
        },
      });
    });

    let lineY = y + 236;
    for (const item of this.summary.breakdown) {
      text(x + 24, lineY, item.label, 13, MUTED);
      text(x + width - 26, lineY, `+${formatScore(item.points)}`, 13, MUTED).setOrigin(1, 0);
      lineY += 20;
    }

    text(x + 24, y + 352, "SCORE", 20, INK).setFontStyle("bold");
    const scoreText = text(x + width - 26, y + 348, "0", 28, ACCENT).setOrigin(1, 0).setFontStyle("bold");
    const counter = { value: 0 };
    this.tweens.add({
      targets: counter,
      value: this.summary.score,
      duration: 1400,
      delay: 700 + this.summary.levels.length * 200,
      ease: "Cubic.out",
      onUpdate: () => scoreText.setText(formatScore(Math.round(counter.value))),
    });
  }

  private playAgain(): void {
    if (!this.ready) return;
    this.ready = false;
    startRun(this.registry);
    this.cameras.main.fadeOut(300, 11, 29, 43);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () =>
      this.scene.start("Level", { level: 0 }),
    );
  }
}
