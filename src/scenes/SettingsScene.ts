import Phaser from "phaser";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../config";
import { onKey } from "../input";
import {
  bindingLabel,
  getSettings,
  updateSettings,
  resetSettings,
  type ActionKey,
  type ColourblindMode,
  type SpeedOption,
} from "../settings";

interface Row {
  label: string;
  value(): string;
  change(delta: 1 | -1): void;
}

const UI_FONT = "Arial, Helvetica, sans-serif";

/**
 * Keyboard-navigable settings screen.
 *
 * Launched from the Title scene (press S) or the pause overlay in LevelScene
 * (also S). Changes persist to localStorage immediately. (a11y #2, #5, #7, #10,
 * #11, #13.)
 */
export class SettingsScene extends Phaser.Scene {
  private cursor = 0;
  private rows: Row[] = [];
  private rowObjects: Phaser.GameObjects.GameObject[] = [];
  private returnTo: "Title" | "Level" = "Title";
  private returnData: Record<string, unknown> = {};
  private rebindingAction: ActionKey | null = null;
  private rebindHint!: Phaser.GameObjects.Text;

  constructor() {
    super("Settings");
  }

  init(data: { returnTo?: "Title" | "Level"; returnData?: Record<string, unknown> }): void {
    this.returnTo = data?.returnTo ?? "Title";
    this.returnData = data?.returnData ?? {};
  }

  create(): void {
    this.cameras.main.setBackgroundColor("#0a1c29");
    this.add
      .graphics()
      .fillStyle(0x102d3c, 0.96)
      .fillRoundedRect(120, 25, 720, 440, 24)
      .lineStyle(2, 0x8dd9c3, 0.55)
      .strokeRoundedRect(120, 25, 720, 440, 24);
    this.add
      .text(VIEW_WIDTH / 2, 50, "GAME SETTINGS", {
        fontFamily: UI_FONT,
        fontSize: "27px",
        fontStyle: "bold",
        color: "#fff3d4",
      })
      .setOrigin(0.5);
    this.add
      .text(VIEW_WIDTH / 2, 90, "↑ ↓ to navigate · ← → to change · B or Backspace to go back", {
        fontFamily: UI_FONT,
        fontSize: "13px",
        color: "#b9d1d0",
      })
      .setOrigin(0.5);

    // Visibility nudge: colour-blind + reduced-motion changes re-bake textures /
    // respawn particles when a level loads, so they don't appear until you start
    // a run (or press Shift+R mid-level). Keeps the user from thinking it's broken.
    this.add
      .text(
        VIEW_WIDTH / 2,
        VIEW_HEIGHT - 50,
        "Colour-blind + reduced-motion changes take effect on next level start\n(or press Shift+R mid-level to restart with new settings)",
        {
          fontFamily: UI_FONT,
          fontSize: "12px",
          color: "#b9d1d0",
          align: "center",
          lineSpacing: 4,
        },
      )
      .setOrigin(0.5);

    this.buildRows();
    this.renderRows();
    this.wireInput();

    this.rebindHint = this.add
      .text(VIEW_WIDTH / 2, VIEW_HEIGHT - 100, "", {
        fontFamily: UI_FONT,
        fontSize: "13px",
        color: "#ffd166",
      })
      .setOrigin(0.5);
  }

  private buildRows(): void {
    const speeds: SpeedOption[] = [0.5, 0.75, 1.0, 1.25];
    const cvdModes: ColourblindMode[] = ["off", "deuteranopia", "protanopia", "tritanopia"];
    const cycle = <T,>(options: T[], current: T, delta: 1 | -1): T => {
      const i = options.indexOf(current);
      const next = (i + delta + options.length) % options.length;
      return options[next];
    };

    this.rows = [
      {
        label: "Game speed",
        value: () => `${Math.round(getSettings().speed * 100)}%`,
        change: (d) => updateSettings({ speed: cycle(speeds, getSettings().speed, d) }),
      },
      {
        label: "Reduced motion",
        value: () => (getSettings().reducedMotion ? "ON" : "OFF"),
        change: () => updateSettings({ reducedMotion: !getSettings().reducedMotion }),
      },
      {
        label: "Colour-blind preset",
        value: () => getSettings().colourblind,
        change: (d) => updateSettings({ colourblind: cycle(cvdModes, getSettings().colourblind, d) }),
      },
      {
        label: "Audio captions",
        value: () => (getSettings().audioCaptions ? "ON" : "OFF"),
        change: () => updateSettings({ audioCaptions: !getSettings().audioCaptions }),
      },
      {
        label: "Auto-jump assist",
        value: () => (getSettings().autoJump ? "ON" : "OFF"),
        change: () => updateSettings({ autoJump: !getSettings().autoJump }),
      },
      this.keyRow("Jump", "jump"),
      this.keyRow("Pause", "pause"),
      this.keyRow("Music", "music"),
      this.keyRow("Restart", "restart"),
      this.keyRow("Quit", "quit"),
      {
        label: "Reset all to defaults",
        value: () => "press →",
        change: () => {
          resetSettings();
          this.renderRows();
        },
      },
    ];
  }

  private keyRow(label: string, action: ActionKey): Row {
    return {
      label,
      value: () => bindingLabel(getSettings().keys[action]),
      change: () => this.startRebinding(action),
    };
  }

  private renderRows(): void {
    for (const object of this.rowObjects) object.destroy();
    this.rowObjects = [];
    const startY = 140;
    this.rows.forEach((row, index) => {
      const selected = index === this.cursor;
      const y = startY + index * 28;
      this.rowObjects.push(
        this.add
          .graphics()
          .fillStyle(selected ? 0x286879 : 0x173b4a, selected ? 1 : 0.58)
          .fillRoundedRect(178, y - 12, 604, 24, 9)
          .lineStyle(1, selected ? 0xffd166 : 0xa9d9d0, selected ? 0.9 : 0.12)
          .strokeRoundedRect(178, y - 12, 604, 24, 9),
      );
      this.rowObjects.push(
        this.add
          .text(198, y, row.label, {
            fontFamily: UI_FONT,
            fontSize: "14px",
            fontStyle: selected ? "bold" : "normal",
            color: selected ? "#fff6df" : "#d0e0df",
          })
          .setOrigin(0, 0.5),
      );
      this.rowObjects.push(
        this.add
          .text(762, y, row.value(), {
            fontFamily: UI_FONT,
            fontSize: "14px",
            fontStyle: "bold",
            color: selected ? "#ffd166" : "#9bc5c2",
          })
          .setOrigin(1, 0.5),
      );
    });
  }

  private wireInput(): void {
    const kb = this.input.keyboard;
    if (!kb) return;
    onKey(kb, "UP", () => this.move(-1));
    onKey(kb, "DOWN", () => this.move(1));
    onKey(kb, "LEFT", () => this.change(-1));
    onKey(kb, "RIGHT", () => this.change(1));
    onKey(kb, "SPACE", () => this.change(1));
    onKey(kb, "ENTER", () => this.change(1));
    // Avoid Esc as the sole back key — it can collapse browser fullscreen.
    // B (mnemonic for Back) and Backspace are safer. Keep Esc too for familiarity
    // but it's not the primary advertised binding.
    onKey(kb, "B", () => this.close());
    onKey(kb, "BACKSPACE", () => this.close());
    onKey(kb, "ESC", () => this.close());
    // Capture ALL keydowns for rebinding
    kb.on("keydown", (event: KeyboardEvent) => {
      if (!this.rebindingAction) return;
      event.preventDefault();
      // Ignore the key you'd use to cancel
      if (event.code === "Escape" || event.code === "Backspace") {
        this.rebindingAction = null;
        this.rebindHint.setText("");
        return;
      }
      const prefix = event.shiftKey ? "ShiftLeft+" : event.ctrlKey ? "ControlLeft+" : "";
      const binding = `${prefix}${event.code}`;
      updateSettings({ keys: { ...getSettings().keys, [this.rebindingAction]: binding } });
      this.rebindingAction = null;
      this.rebindHint.setText("");
      this.renderRows();
    });
  }

  private move(delta: 1 | -1): void {
    if (this.rebindingAction) return;
    this.cursor = (this.cursor + delta + this.rows.length) % this.rows.length;
    this.renderRows();
  }

  private change(delta: 1 | -1): void {
    if (this.rebindingAction) return;
    this.rows[this.cursor].change(delta);
    this.renderRows();
  }

  private startRebinding(action: ActionKey): void {
    this.rebindingAction = action;
    this.rebindHint.setText(`Press any key to bind "${action}" (Esc to cancel)…`);
  }

  private close(): void {
    this.scene.start(this.returnTo, this.returnData);
  }
}
