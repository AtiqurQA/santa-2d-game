import Phaser from "phaser";
import { audio } from "../audio";
import { createBackdrop, type Backdrop } from "../backdrop";
import { GROUND_DEPTH, GROUND_TOP, VIEW_HEIGHT, VIEW_WIDTH } from "../config";
import { onKey } from "../input";
import { LEVELS } from "../levels";
import { ELF_RUN_FRAMES, GIFT_KEYS, createTextures } from "../textures";
import { getHighestUnlockedLevel, LIVES_KEY, startRun } from "./LevelScene";

export class TitleScene extends Phaser.Scene {
  private backdrop!: Backdrop;
  private ground!: Phaser.GameObjects.TileSprite;
  private scroll = 0;
  private starting = false;
  private levelSelectionText!: Phaser.GameObjects.Text;

  constructor() {
    super("Title");
  }

  create(): void {
    createTextures(this);
    this.starting = false;
    this.backdrop = createBackdrop(this, LEVELS[0].theme);
    this.ground = this.add.tileSprite(0, GROUND_TOP, VIEW_WIDTH, GROUND_DEPTH, "ground").setOrigin(0).setDepth(2);
    this.add
      .graphics()
      .fillStyle(0x0b2637, 0.78)
      .fillRoundedRect(86, 34, 788, 402, 28)
      .lineStyle(2, 0xc3f0e2, 0.24)
      .strokeRoundedRect(86, 34, 788, 402, 28)
      .setDepth(3);

    if (!this.anims.exists("elf-run")) {
      this.anims.create({ key: "elf-run", frames: ELF_RUN_FRAMES.map((key) => ({ key })), frameRate: 12, repeat: -1 });
    }
    this.add.sprite(260, GROUND_TOP + 1, "elf-idle").setOrigin(0.5, 1).setScale(2).setDepth(5).play("elf-run");
    GIFT_KEYS.forEach((key, index) => {
      const gift = this.add.image(560 + index * 70, GROUND_TOP - 70 - (index % 2) * 30, key).setScale(1.6).setDepth(4);
      this.tweens.add({ targets: gift, y: gift.y - 10, duration: 700 + index * 90, yoyo: true, repeat: -1, ease: "Sine.inOut" });
    });

    this.add
      .graphics()
      .fillStyle(0x1c4a56, 1)
      .fillRoundedRect(VIEW_WIDTH / 2 - 88, 59, 176, 27, 14)
      .setDepth(19);
    const title = this.add
      .text(VIEW_WIDTH / 2, 126, "SAVE CHRISTMAS!", {
        fontFamily: "Arial, Helvetica, sans-serif",
        fontSize: "56px",
        fontStyle: "bold",
        color: "#fff3d4",
      })
      .setOrigin(0.5)
      .setDepth(20)
      .setShadow(0, 4, "#071923", 8, false, true);
    this.add
      .text(VIEW_WIDTH / 2, 73, "A WINTER ADVENTURE", {
        fontFamily: "Arial, Helvetica, sans-serif",
        fontSize: "12px",
        fontStyle: "bold",
        color: "#c5e9d8",
        letterSpacing: 2,
      })
      .setOrigin(0.5)
      .setDepth(20);
    this.tweens.add({ targets: title, scale: 1.025, duration: 1100, yoyo: true, repeat: -1, ease: "Sine.inOut" });

    const style = { fontFamily: "Arial, Helvetica, sans-serif", color: "#f0f7f2" };
    this.add
      .text(VIEW_WIDTH / 2, 177, "THE GREAT PRESENT HEIST", {
        ...style,
        fontSize: "17px",
        fontStyle: "bold",
        color: "#ffd166",
        letterSpacing: 1,
      })
      .setOrigin(0.5)
      .setDepth(20);
    this.add
      .text(
        VIEW_WIDTH / 2,
        232,
        `Dash through a snowy village, dodge the hazards,\nand bring every present safely to Santa's sleigh.`,
        {
          ...style,
          fontSize: "16px",
          align: "center",
          lineSpacing: 9,
        },
      )
      .setOrigin(0.5)
      .setDepth(20);

    this.add
      .graphics()
      .fillStyle(0x8e5c28, 1)
      .fillRoundedRect(326, 299, 308, 56, 18)
      .fillStyle(0xffc857, 1)
      .fillRoundedRect(326, 291, 308, 56, 18)
      .lineStyle(2, 0xffe7a5, 0.9)
      .strokeRoundedRect(326, 291, 308, 56, 18)
      .setDepth(19);
    const prompt = this.add
      .text(VIEW_WIDTH / 2, 300, "START ADVENTURE", {
        ...style,
        fontSize: "17px",
        fontStyle: "bold",
        color: "#173a43",
        letterSpacing: 1,
      })
      .setOrigin(0.5)
      .setPosition(VIEW_WIDTH / 2, 319)
      .setDepth(20);
    this.tweens.add({ targets: prompt, scale: 1.03, duration: 750, yoyo: true, repeat: -1, ease: "Sine.inOut" });

    this.levelSelectionText = this.add
      .text(VIEW_WIDTH / 2, VIEW_HEIGHT - 26, `1 new run · 2–${LEVELS.length} unlock at 50% presents · M music · S settings`, {
        ...style,
        fontSize: "12px",
        color: "#c8dddc",
      })
      .setOrigin(0.5)
      .setDepth(20);

    const keyboard = this.input.keyboard;
    keyboard?.on("keydown-SPACE", () => this.startLevel(0));
    keyboard?.on("keydown-ENTER", () => this.startLevel(0));
    if (keyboard) onKey(keyboard, "M", () => audio.toggleMusic());
    // Open the Settings scene (a11y #2, #5, #7, #10, #11, #13). Also accepts
    // the comma key for keyboards where S is remapped.
    if (keyboard) onKey(keyboard, "S", () => this.scene.start("Settings", { returnTo: "Title" }));
    keyboard?.on("keydown", (event: KeyboardEvent) => {
      const level = Number(event.key) - 1;
      if (Number.isInteger(level) && level >= 0 && level < LEVELS.length) this.startLevel(level);
    });
    this.input.on("pointerdown", () => this.startLevel(0));

    audio.play(LEVELS[0].song);
  }

  update(_time: number, delta: number): void {
    this.scroll += delta * 0.23;
    this.ground.tilePositionX = this.scroll;
    this.backdrop.update(this.scroll, delta);
  }

  private startLevel(level: number): void {
    if (this.starting || !Number.isInteger(level) || level < 0 || level >= LEVELS.length) return;
    const lives = this.registry.get(LIVES_KEY);
    if (
      level > getHighestUnlockedLevel(this.registry) ||
      (level > 0 && (typeof lives !== "number" || lives < 0))
    ) {
      this.levelSelectionText.setText("Collect 50% of each earlier stage's presents to unlock this level.");
      return;
    }
    this.starting = true;
    if (level === 0) startRun(this.registry);
    this.cameras.main.fadeOut(300, 11, 29, 43);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start("Level", { level }));
  }
}
