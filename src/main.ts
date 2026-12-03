import Phaser from "phaser";
import { GRAVITY, VIEW_HEIGHT, VIEW_WIDTH } from "./config";
import { LEVELS, findUnsafeEnemies } from "./levels";
import { EndingScene } from "./scenes/EndingScene";
import { LevelScene } from "./scenes/LevelScene";
import { ResultsScene } from "./scenes/ResultsScene";
import { SettingsScene } from "./scenes/SettingsScene";
import { TitleScene } from "./scenes/TitleScene";
import "./style.css";

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: VIEW_WIDTH,
  height: VIEW_HEIGHT,
  backgroundColor: "#a9ddf2",
  pixelArt: true,
  roundPixels: true,
  physics: {
    default: "arcade",
    arcade: {
      gravity: { x: 0, y: GRAVITY },
      // Step physics with the real frame time so motion stays smooth on 120/144Hz screens.
      fixedStep: false,
      debug: false,
    },
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [TitleScene, LevelScene, EndingScene, ResultsScene, SettingsScene],
});

window.addEventListener("beforeunload", () => game.destroy(true));

// While developing (npm run dev), warn about enemies placed where they can't be passed fairly,
// and expose the game on window for debugging + Playwright level screenshots. Not shipped in prod.
if (import.meta.env.DEV) {
  (window as unknown as { __game: Phaser.Game }).__game = game;
  for (const level of LEVELS) {
    for (const problem of findUnsafeEnemies(level)) console.warn(`[level check] ${problem}`);
  }
}
