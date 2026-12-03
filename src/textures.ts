import Phaser from "phaser";
import type { PowerUpKind } from "./powerUps";

type Graphics = Phaser.GameObjects.Graphics;

export const POWER_UP_TEXTURE_KEYS: Record<PowerUpKind, string> = {
  shield: "powerup-shield",
  dash: "powerup-dash",
  "double-jump": "powerup-double-jump",
};

/** Boot x/y for each foot, arm y for back/front arm, and a body bob offset. */
interface ElfPose {
  feet: [number, number, number, number];
  arms: [number, number];
  bob: number;
}

const ELF_POSES: Record<string, ElfPose> = {
  "elf-idle": { feet: [6, 34, 18, 34], arms: [19, 19], bob: 0 },
  "elf-run-0": { feet: [2, 34, 22, 34], arms: [21, 17], bob: 1 },
  "elf-run-1": { feet: [8, 34, 15, 31], arms: [19, 19], bob: 0 },
  "elf-run-2": { feet: [3, 32, 22, 34], arms: [17, 21], bob: 1 },
  "elf-run-3": { feet: [15, 34, 8, 31], arms: [19, 19], bob: 0 },
  "elf-jump": { feet: [5, 31, 20, 33], arms: [12, 12], bob: 0 },
};

export const ELF_RUN_FRAMES = ["elf-run-0", "elf-run-1", "elf-run-2", "elf-run-3"];
export const GIFT_KEYS = ["gift-0", "gift-1", "gift-2", "gift-3"];
export const ENEMY_SNOWMAN_FRAMES = ["snowman-enemy-0", "snowman-enemy-1"];
export const REINDEER_FRAMES = ["reindeer-0", "reindeer-1"];

function drawEnemySnowman(g: Graphics, frame: number, eyeColor: number = 0xff2e45): void {
  const b = frame; // upper body bobs down a pixel on the second frame
  // Stick arms, raised menacingly (frame 0) or swinging lower (frame 1)
  g.fillStyle(0x5a3d2c);
  const arms =
    frame === 0
      ? [
          [9, 21],
          [6, 18],
          [3, 15],
          [31, 21],
          [34, 18],
          [37, 15],
        ]
      : [
          [8, 24],
          [4, 22],
          [1, 20],
          [31, 24],
          [35, 22],
          [39, 20],
        ];
  for (const [x, y] of arms) g.fillRect(x, y, 4, 2);
  if (frame === 0) {
    g.fillRect(2, 11, 2, 5);
    g.fillRect(40, 11, 2, 5);
  }
  // Icy blue body
  g.fillStyle(0x7fb6df);
  g.fillCircle(22, 46, 14);
  g.fillCircle(22, 27 + b, 10);
  g.fillCircle(22, 14 + b, 7);
  g.fillStyle(0xc4e4f8);
  g.fillCircle(20, 44, 11);
  g.fillCircle(20, 25 + b, 7);
  g.fillCircle(21, 13 + b, 5);
  // Dark purple scarf
  g.fillStyle(0x4b2373);
  g.fillRect(14, 19 + b, 16, 4);
  g.fillRect(15, 21 + b, 4, 9);
  // Jagged ice crown
  g.fillStyle(0x2f6fb8);
  g.fillRect(15, 6 + b, 14, 3);
  g.fillTriangle(15, 7 + b, 17, 0 + b, 20, 7 + b);
  g.fillTriangle(19, 7 + b, 22, 0 + b, 25, 7 + b);
  g.fillTriangle(24, 7 + b, 27, 1 + b, 29, 7 + b);
  g.fillStyle(0xbfe8ff);
  g.fillRect(17, 3 + b, 1, 3);
  g.fillRect(22, 3 + b, 1, 3);
  // Angry brows, glowing red eyes, frown
  g.fillStyle(0x1b2433);
  g.fillRect(17, 9 + b, 2, 1);
  g.fillRect(19, 10 + b, 2, 1);
  g.fillRect(24, 10 + b, 2, 1);
  g.fillRect(26, 9 + b, 2, 1);
  g.fillRect(19, 18 + b, 1, 1);
  g.fillRect(20, 17 + b, 4, 1);
  g.fillRect(24, 18 + b, 1, 1);
  g.fillRect(21, 27 + b, 2, 2);
  g.fillRect(21, 33, 2, 2);
  // Eye colour: red by default, swapped to bright yellow by rebakeEnemyEyes() when
  // the user has a colourblind preset on (a11y #7).
  g.fillStyle(eyeColor);
  g.fillRect(18, 11 + b, 3, 2);
  g.fillRect(24, 11 + b, 3, 2);
  g.fillStyle(0xffd1d6);
  g.fillRect(19, 11 + b, 1, 1);
  g.fillRect(25, 11 + b, 1, 1);
  // Icicle nose
  g.fillStyle(0xe6f7ff);
  g.fillTriangle(25, 13 + b, 32, 15 + b, 25, 16 + b);
}

function drawToySoldier(g: Graphics): void {
  // Boots and blue trousers.
  g.fillStyle(0x302a31);
  g.fillRect(10, 52, 13, 7);
  g.fillRect(28, 52, 13, 7);
  g.fillStyle(0x315a9a);
  g.fillRect(13, 41, 10, 13);
  g.fillRect(28, 41, 10, 13);
  // Red uniform, gold buttons and shoulder trim.
  g.fillStyle(0x9e1d2f);
  g.fillRect(10, 24, 31, 21);
  g.fillStyle(0xd6334a);
  g.fillRect(13, 22, 25, 19);
  g.fillStyle(0xffd34f);
  g.fillRect(13, 24, 4, 5);
  g.fillRect(34, 24, 4, 5);
  g.fillRect(24, 27, 3, 3);
  g.fillRect(24, 34, 3, 3);
  g.fillRect(24, 41, 3, 3);
  // Face and tall ceremonial hat.
  g.fillStyle(0xf2b27d);
  g.fillRect(18, 10, 18, 14);
  g.fillRect(34, 15, 5, 4);
  g.fillStyle(0x302a31);
  g.fillRect(29, 15, 2, 3);
  g.fillRect(32, 20, 5, 2);
  g.fillStyle(0x1d2636);
  g.fillRect(15, 5, 24, 7);
  g.fillRect(19, 0, 16, 7);
  g.fillStyle(0xc8283c);
  g.fillRect(19, 6, 16, 3);
  g.fillStyle(0xffd34f);
  g.fillRect(25, 1, 5, 5);
  // A broad gold-edged shield stays on the soldier's leading side.
  g.fillStyle(0xffd34f);
  g.fillRect(37, 27, 12, 24);
  g.fillRect(39, 51, 8, 4);
  g.fillStyle(0x376b9c);
  g.fillRect(39, 29, 8, 20);
  g.fillStyle(0xbdeaff);
  g.fillRect(40, 31, 2, 13);
  g.fillRect(43, 36, 2, 2);
}

function drawReindeer(g: Graphics, frame: number): void {
  // Antlers
  g.fillStyle(0xd9b98a);
  g.fillRect(30, 0, 1, 7);
  g.fillRect(27, 2, 3, 1);
  g.fillRect(34, 0, 1, 7);
  g.fillRect(35, 2, 3, 1);
  // Body, neck and head
  g.fillStyle(0x8b5a3c);
  g.fillRect(8, 13, 22, 10);
  g.fillRect(27, 7, 5, 9);
  g.fillRect(29, 6, 9, 6);
  g.fillStyle(0xb07a52);
  g.fillRect(10, 20, 18, 3);
  g.fillRect(36, 8, 3, 3);
  g.fillStyle(0x2a1d17);
  g.fillRect(39, 8, 1, 2);
  g.fillRect(32, 7, 1, 1);
  // Tail
  g.fillStyle(0xf4fbff);
  g.fillRect(5, 13, 3, 3);
  // Red harness with a gold bell
  g.fillStyle(0xc8283c);
  g.fillRect(24, 13, 2, 10);
  g.fillStyle(0xffd34f);
  g.fillRect(24, 22, 3, 2);
  // Legs: stretched out mid-gallop, or tucked
  g.fillStyle(0x6b4430);
  const legs =
    frame === 0
      ? [
          [8, 23, 7],
          [11, 23, 6],
          [26, 23, 7],
          [29, 23, 6],
        ]
      : [
          [11, 23, 4],
          [14, 23, 4],
          [23, 23, 4],
          [26, 23, 4],
        ];
  for (const [x, y, h] of legs) g.fillRect(x, y, 2, h);
}

function bake(scene: Phaser.Scene, key: string, width: number, height: number, draw: (g: Graphics) => void): void {
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  draw(g);
  g.generateTexture(key, width, height);
  g.destroy();
}

function drawElf(g: Graphics, { feet, arms, bob: b }: ElfPose): void {
  // Legs
  g.fillStyle(0x1d4f3a);
  for (const [x, y] of [
    [feet[0], feet[1]],
    [feet[2], feet[3]],
  ]) {
    const top = 31 + b;
    if (y > top) g.fillRect(x + 2, top, 5, y - top);
  }
  // Boots with a curled toe
  g.fillStyle(0x643a2b);
  g.fillRect(feet[0], feet[1], 9, 5);
  g.fillRect(feet[2], feet[3], 9, 5);
  g.fillRect(feet[0] + 8, feet[1] - 1, 2, 2);
  g.fillRect(feet[2] + 8, feet[3] - 1, 2, 2);
  // Back arm
  g.fillStyle(0x1f6a4b);
  g.fillRect(1, arms[0] + b, 6, 10);
  // Tunic with a zig-zag hem
  g.fillStyle(0x247755);
  g.fillRect(5, 17 + b, 22, 14);
  g.fillRect(5, 31 + b, 4, 2);
  g.fillRect(14, 31 + b, 4, 2);
  g.fillRect(23, 31 + b, 4, 2);
  // Belt
  g.fillStyle(0x3a2a22);
  g.fillRect(5, 25 + b, 22, 3);
  g.fillStyle(0xffd34f);
  g.fillRect(14, 24 + b, 5, 5);
  // Front arm and hand
  g.fillStyle(0x2b8a62);
  g.fillRect(25, arms[1] + b, 6, 10);
  g.fillStyle(0xf2b27d);
  g.fillRect(26, arms[1] + b + 9, 4, 3);
  // Head
  g.fillRect(8, 7 + b, 17, 12);
  g.fillRect(25, 9 + b, 4, 5);
  g.fillRect(28, 7 + b, 2, 3);
  g.fillStyle(0xf08a7a);
  g.fillRect(21, 15 + b, 3, 2);
  g.fillStyle(0x302a31);
  g.fillRect(20, 11 + b, 2, 3);
  // Hat flopping backwards
  g.fillStyle(0xb72d42);
  g.fillRect(8, 1 + b, 16, 6);
  g.fillRect(3, 3 + b, 7, 4);
  g.fillStyle(0xfff0cf);
  g.fillRect(6, 6 + b, 20, 3);
  g.fillRect(0, 3 + b, 4, 4);
}

function drawGift(g: Graphics, box: number, ribbon: number): void {
  g.fillStyle(box);
  g.fillRect(1, 7, 20, 15);
  g.fillStyle(0x000000, 0.18);
  g.fillRect(1, 18, 20, 4);
  g.fillStyle(ribbon);
  g.fillRect(9, 7, 4, 15);
  g.fillRect(1, 12, 20, 4);
  g.fillRect(4, 1, 6, 5);
  g.fillRect(12, 1, 6, 5);
  g.fillRect(9, 4, 4, 4);
  g.fillStyle(0xffffff, 0.45);
  g.fillRect(2, 8, 3, 3);
}

function drawShieldPowerUp(g: Graphics): void {
  g.fillStyle(0x244b78);
  g.fillRect(4, 3, 24, 17);
  g.fillRect(6, 20, 20, 5);
  g.fillRect(9, 25, 14, 4);
  g.fillTriangle(9, 28, 23, 28, 16, 32);
  g.fillStyle(0x75bce5);
  g.fillRect(6, 5, 20, 13);
  g.fillRect(8, 18, 16, 4);
  g.fillRect(11, 22, 10, 3);
  g.fillTriangle(11, 24, 21, 24, 16, 29);
  g.fillStyle(0xf4fbff);
  g.fillRect(15, 7, 2, 14);
  g.fillRect(10, 13, 12, 2);
  g.fillRect(12, 9, 2, 2);
  g.fillRect(18, 17, 2, 2);
  g.fillRect(18, 9, 2, 2);
  g.fillRect(12, 17, 2, 2);
}

function drawDashPowerUp(g: Graphics): void {
  g.fillStyle(0xf4fbff);
  g.fillCircle(17, 16, 12);
  g.fillStyle(0xd6334a);
  g.fillTriangle(8, 7, 13, 4, 28, 19);
  g.fillTriangle(4, 15, 7, 10, 23, 26);
  g.fillStyle(0xffd34f);
  g.fillRect(13, 12, 7, 7);
  g.fillStyle(0xf4fbff);
  g.fillRect(0, 7, 7, 2);
  g.fillRect(2, 13, 5, 2);
  g.fillRect(0, 20, 7, 2);
}

function drawCocoaPowerUp(g: Graphics): void {
  g.fillStyle(0x6a3b2b);
  g.fillRect(7, 12, 18, 17);
  g.fillRect(9, 29, 14, 2);
  g.fillRect(24, 16, 5, 3);
  g.fillRect(27, 19, 3, 6);
  g.fillRect(24, 24, 5, 3);
  g.fillStyle(0xc8283c);
  g.fillRect(5, 14, 18, 14);
  g.fillRect(8, 28, 14, 2);
  g.fillStyle(0x4a2b24);
  g.fillRect(8, 13, 13, 4);
  g.fillStyle(0xf4fbff);
  g.fillRect(9, 7, 7, 6);
  g.fillRect(15, 5, 7, 8);
  g.fillRect(20, 9, 5, 4);
  g.fillStyle(0xffd34f);
  g.fillRect(10, 18, 3, 3);
  g.fillRect(16, 22, 3, 3);
  g.fillStyle(0xbdeaff);
  g.fillRect(10, 2, 2, 4);
  g.fillRect(18, 1, 2, 3);
}

function drawPine(g: Graphics, cx: number, bottom: number, height: number, color: number, snow: number): void {
  const w = height * 0.62;
  g.fillStyle(color);
  for (let tier = 0; tier < 3; tier += 1) {
    const tierBottom = bottom - tier * height * 0.27;
    const tierWidth = w * (1 - tier * 0.26);
    const tierTop = tierBottom - height * 0.45;
    g.fillTriangle(cx - tierWidth / 2, tierBottom, cx, tierTop, cx + tierWidth / 2, tierBottom);
  }
  g.fillStyle(snow);
  for (let tier = 0; tier < 3; tier += 1) {
    const tierBottom = bottom - tier * height * 0.27;
    const tierTop = tierBottom - height * 0.45;
    const capHeight = height * 0.12;
    const capWidth = w * (1 - tier * 0.26) * 0.27;
    g.fillTriangle(cx - capWidth / 2, tierTop + capHeight, cx, tierTop, cx + capWidth / 2, tierTop + capHeight);
  }
}

export function createTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists("elf-idle")) return;

  for (const [key, pose] of Object.entries(ELF_POSES)) {
    bake(scene, key, 32, 40, (g) => drawElf(g, pose));
  }

  const giftColors: [number, number][] = [
    [0xd6334a, 0xffd34f],
    [0x2f9e6b, 0xf4fbff],
    [0x3f7fd6, 0xffd34f],
    [0x8f5bd6, 0xf4fbff],
  ];
  giftColors.forEach(([box, ribbon], index) => bake(scene, GIFT_KEYS[index], 22, 22, (g) => drawGift(g, box, ribbon)));

  bake(scene, POWER_UP_TEXTURE_KEYS.shield, 32, 32, drawShieldPowerUp);
  bake(scene, POWER_UP_TEXTURE_KEYS.dash, 32, 32, drawDashPowerUp);
  bake(scene, POWER_UP_TEXTURE_KEYS["double-jump"], 32, 32, drawCocoaPowerUp);

  bake(scene, "toy-soldier", 52, 60, drawToySoldier);

  bake(scene, "ground", 64, 100, (g) => {
    g.fillStyle(0x8c6655);
    g.fillRect(0, 0, 64, 100);
    g.fillStyle(0x75554b);
    for (const [x, y, w] of [
      [6, 30, 8],
      [30, 46, 10],
      [48, 24, 6],
      [14, 64, 12],
      [44, 76, 8],
      [4, 88, 6],
    ]) {
      g.fillRect(x, y, w, 4);
    }
    g.fillStyle(0xd8eff8);
    g.fillRect(0, 10, 64, 4);
    g.fillStyle(0xf4fbff);
    g.fillRect(0, 0, 64, 11);
    g.fillRect(4, 11, 14, 3);
    g.fillRect(28, 11, 18, 4);
    g.fillRect(54, 11, 8, 2);
  });

  bake(scene, "snow-platform", 32, 20, (g) => {
    g.fillStyle(0x8c6655);
    g.fillRect(0, 0, 32, 20);
    g.fillStyle(0x6b4a3d);
    g.fillRect(0, 13, 32, 2);
    g.fillRect(15, 7, 2, 13);
    g.fillStyle(0xd8eff8);
    g.fillRect(0, 7, 32, 2);
    g.fillStyle(0xf4fbff);
    g.fillRect(0, 0, 32, 7);
    g.fillRect(3, 7, 9, 2);
    g.fillRect(20, 7, 7, 3);
  });

  bake(scene, "spike", 32, 24, (g) => {
    const spikes: [number, number, number][] = [
      [0, 5, 11],
      [10, 16, 22],
      [21, 27, 32],
    ];
    // Pass 1: dark navy outline so the spike doesn't disappear against snow (a11y #4).
    spikes.forEach(([left, tip, right], i) => {
      const top = i === 1 ? 0 : 5;
      g.fillStyle(0x1b2433);
      g.fillTriangle(Math.max(0, left - 1), 24, tip, Math.max(0, top - 1), Math.min(32, right + 1), 24);
    });
    // Pass 2: ice-blue body + bright highlight.
    spikes.forEach(([left, tip, right], i) => {
      const top = i === 1 ? 0 : 5;
      g.fillStyle(0x7cc2e4);
      g.fillTriangle(left, 24, tip, top, right, 24);
      g.fillStyle(0xd9f3ff);
      g.fillTriangle(left + 2, 24, tip, top + 3, tip, 24);
    });
  });

  bake(scene, "heart", 15, 13, (g) => {
    g.fillStyle(0xe8364f);
    g.fillRect(1, 1, 5, 6);
    g.fillRect(9, 1, 5, 6);
    g.fillRect(0, 2, 15, 5);
    g.fillRect(2, 7, 11, 2);
    g.fillRect(4, 9, 7, 2);
    g.fillRect(6, 11, 3, 2);
    g.fillStyle(0xffffff, 0.6);
    g.fillRect(2, 2, 2, 2);
  });

  bake(scene, "flake", 6, 6, (g) => {
    g.fillStyle(0xffffff);
    g.fillCircle(3, 3, 3);
  });

  bake(scene, "dust", 4, 4, (g) => {
    g.fillStyle(0xffffff);
    g.fillRect(0, 0, 4, 4);
  });

  bake(scene, "sparkle", 9, 9, (g) => {
    g.fillStyle(0xfff3a6);
    g.fillRect(3, 0, 3, 9);
    g.fillRect(0, 3, 9, 3);
    g.fillStyle(0xffffff);
    g.fillRect(3, 3, 3, 3);
  });

  bake(scene, "sleigh", 128, 76, (g) => {
    // Sack of presents
    g.fillStyle(0x8b5a3c);
    g.fillRect(28, 10, 54, 30);
    g.fillRect(34, 4, 42, 8);
    g.fillStyle(0xd6334a);
    g.fillRect(38, 0, 12, 10);
    g.fillStyle(0x3f7fd6);
    g.fillRect(58, 0, 14, 8);
    g.fillStyle(0xffd34f);
    g.fillRect(42, 0, 3, 10);
    g.fillRect(64, 0, 3, 8);
    // Body
    g.fillStyle(0xc8283c);
    g.fillRect(6, 18, 20, 42);
    g.fillRect(10, 32, 98, 28);
    g.fillRect(100, 24, 12, 22);
    g.fillStyle(0x9e1d2f);
    g.fillRect(10, 54, 98, 6);
    // Gold trim and runners
    g.fillStyle(0xffd34f);
    g.fillRect(6, 16, 20, 3);
    g.fillRect(10, 44, 98, 3);
    g.fillRect(100, 22, 14, 3);
    g.fillRect(24, 60, 4, 10);
    g.fillRect(90, 60, 4, 10);
    g.fillRect(4, 70, 112, 4);
    g.fillRect(114, 58, 4, 14);
    g.fillRect(108, 56, 8, 4);
  });

  bake(scene, "house", 112, 100, (g) => {
    g.fillStyle(0x8b4a3c);
    g.fillRect(78, 12, 12, 26);
    g.fillStyle(0xf4fbff);
    g.fillRect(76, 8, 16, 5);
    g.fillStyle(0x9a5b45);
    g.fillRect(8, 44, 96, 56);
    g.fillStyle(0x7f4936);
    for (let y = 52; y < 100; y += 10) g.fillRect(8, y, 96, 2);
    g.fillStyle(0xf4fbff);
    g.fillTriangle(0, 50, 56, 6, 112, 50);
    g.fillStyle(0xd8eff8);
    g.fillRect(6, 46, 100, 4);
    g.fillStyle(0xffd36b);
    g.fillRect(18, 60, 22, 18);
    g.fillRect(72, 60, 22, 18);
    g.fillStyle(0x5e3a2e);
    g.fillRect(28, 60, 2, 18);
    g.fillRect(18, 68, 22, 2);
    g.fillRect(82, 60, 2, 18);
    g.fillRect(72, 68, 22, 2);
    g.fillRect(48, 70, 18, 30);
    g.fillStyle(0x2f8a55);
    g.fillCircle(57, 62, 6);
    g.fillStyle(0x5e3a2e);
    g.fillCircle(57, 62, 3);
    g.fillStyle(0xd6334a);
    g.fillRect(55, 66, 4, 3);
  });

  bake(scene, "tree", 56, 88, (g) => {
    g.fillStyle(0x6b4a36);
    g.fillRect(24, 74, 8, 14);
    drawPine(g, 28, 80, 80, 0x2e7d55, 0xf4fbff);
  });

  bake(scene, "tree-big", 76, 128, (g) => {
    g.fillStyle(0x5a3d2c);
    g.fillRect(33, 110, 10, 18);
    drawPine(g, 38, 116, 118, 0x225f45, 0xf4fbff);
  });

  bake(scene, "tree-lights", 56, 92, (g) => {
    g.fillStyle(0x6b4a36);
    g.fillRect(24, 78, 8, 14);
    drawPine(g, 28, 84, 80, 0x2e7d55, 0xf4fbff);
    const lights = [0xff5d73, 0xffd34f, 0x6fd3ff, 0xff9f43];
    [
      [16, 74],
      [28, 70],
      [40, 75],
      [20, 54],
      [34, 50],
      [26, 36],
    ].forEach(([x, y], i) => {
      g.fillStyle(lights[i % lights.length]);
      g.fillRect(x, y, 3, 3);
    });
    g.fillStyle(0xffd34f);
    g.fillRect(26, 0, 4, 10);
    g.fillRect(23, 3, 10, 4);
  });

  bake(scene, "lamp", 20, 80, (g) => {
    g.fillStyle(0xffe08a, 0.35);
    g.fillCircle(10, 12, 10);
    g.fillStyle(0x2f3b46);
    g.fillRect(8, 18, 4, 56);
    g.fillRect(5, 74, 10, 6);
    g.fillRect(4, 4, 12, 3);
    g.fillRect(4, 17, 12, 2);
    g.fillStyle(0xffe08a);
    g.fillRect(6, 7, 8, 10);
  });

  bake(scene, "snowman", 44, 60, (g) => {
    g.fillStyle(0xdcebf3);
    g.fillCircle(22, 46, 14);
    g.fillCircle(22, 27, 10);
    g.fillCircle(22, 13, 7);
    g.fillStyle(0xffffff);
    g.fillCircle(20, 44, 12);
    g.fillCircle(20, 25, 8);
    g.fillCircle(21, 12, 5);
    g.fillStyle(0xd6334a);
    g.fillRect(14, 18, 16, 4);
    g.fillRect(24, 20, 4, 9);
    g.fillStyle(0xff8c2a);
    g.fillTriangle(24, 12, 34, 14, 24, 16);
    g.fillStyle(0x302a31);
    g.fillRect(19, 10, 2, 2);
    g.fillRect(25, 10, 2, 2);
    g.fillRect(14, 5, 16, 3);
    g.fillRect(17, 0, 10, 6);
    g.fillRect(21, 27, 2, 2);
    g.fillRect(21, 33, 2, 2);
    // Friendly smile and rosy cheeks, so decoration snowmen read as harmless.
    g.fillRect(17, 15, 1, 1);
    g.fillRect(18, 16, 5, 1);
    g.fillRect(23, 15, 1, 1);
    g.fillStyle(0xf4a3a8);
    g.fillRect(16, 12, 2, 2);
  });

  bake(scene, "snowman-boss", 80, 110, (g) => {
    g.fillStyle(0x9bb7d5);
    g.fillCircle(40, 84, 28);
    g.fillCircle(40, 48, 23);
    g.fillStyle(0xf4fbff);
    g.fillCircle(37, 81, 25);
    g.fillCircle(37, 45, 20);
    // Broad scarf and its trailing end.
    g.fillStyle(0xa92343);
    g.fillRect(17, 61, 43, 9);
    g.fillRect(47, 68, 8, 17);
    g.fillStyle(0xffd34f);
    g.fillRect(20, 64, 37, 3);
    // Branch arms.
    g.fillStyle(0x60452f);
    g.fillRect(8, 64, 12, 4);
    g.fillRect(5, 57, 4, 10);
    g.fillRect(60, 64, 12, 4);
    g.fillRect(69, 57, 4, 10);
    // Crowned top hat.
    g.fillStyle(0x26354f);
    g.fillRect(21, 19, 38, 6);
    g.fillRect(27, 4, 27, 17);
    g.fillStyle(0xd6334a);
    g.fillRect(27, 16, 27, 5);
    g.fillStyle(0xffd34f);
    g.fillRect(35, 7, 11, 6);
    g.fillRect(39, 3, 4, 14);
    // Face and carrot nose.
    g.fillStyle(0x302a31);
    g.fillRect(29, 39, 5, 5);
    g.fillRect(46, 39, 5, 5);
    g.fillTriangle(50, 46, 67, 50, 50, 54);
    g.fillStyle(0x9f542d);
    g.fillRect(30, 52, 4, 3);
    g.fillRect(38, 56, 4, 3);
    g.fillRect(46, 52, 4, 3);
    // Coal buttons and gold shoulder epaulettes.
    g.fillStyle(0x302a31);
    g.fillRect(34, 76, 6, 6);
    g.fillRect(34, 90, 6, 6);
    g.fillStyle(0xffd34f);
    g.fillRect(17, 72, 6, 5);
    g.fillRect(57, 72, 6, 5);
  });

  bake(scene, "snowball", 16, 16, (g) => {
    g.fillStyle(0x74bce0);
    g.fillRect(3, 1, 10, 14);
    g.fillRect(1, 3, 14, 10);
    g.fillStyle(0xf4fbff);
    g.fillRect(4, 3, 5, 4);
    g.fillRect(2, 6, 3, 4);
  });

  bake(scene, "checkpoint", 32, 64, (g) => {
    g.fillStyle(0x72513d);
    g.fillRect(5, 8, 4, 53);
    g.fillStyle(0xfff5d9);
    g.fillRect(2, 59, 10, 4);
    g.fillStyle(0x2f9e6b);
    g.fillRect(9, 8, 20, 17);
    g.fillRect(14, 25, 4, 4);
    g.fillStyle(0xf4fbff);
    g.fillRect(12, 12, 4, 4);
    g.fillRect(21, 17, 4, 4);
    g.fillStyle(0xffd34f);
    g.fillRect(17, 12, 4, 7);
    g.fillRect(15, 14, 8, 3);
  });
  // Enemy snowman: icy blue body, ice crown, red eyes, angry brows and raised stick
  // arms, so it never looks like the friendly white decoration snowmen.
  ENEMY_SNOWMAN_FRAMES.forEach((key, frame) => bake(scene, key, 44, 60, (g) => drawEnemySnowman(g, frame)));

  REINDEER_FRAMES.forEach((key, frame) => bake(scene, key, 40, 32, (g) => drawReindeer(g, frame)));

  bake(scene, "candy", 24, 72, (g) => {
    g.fillStyle(0xfff7f2);
    g.fillRect(12, 14, 8, 58);
    g.fillRect(4, 6, 16, 8);
    g.fillRect(2, 10, 8, 14);
    g.fillStyle(0xd6334a);
    for (let y = 18; y < 72; y += 10) g.fillRect(12, y, 8, 4);
    g.fillRect(14, 6, 4, 8);
    g.fillRect(6, 6, 4, 6);
    g.fillRect(2, 16, 8, 4);
  });

  // Candy Cane Lane: a gingerbread house with icing on the roof and gumdrops.
  bake(scene, "gingerbread", 84, 84, (g) => {
    g.fillStyle(0xa8642f);
    g.fillRect(10, 40, 64, 44);
    g.fillTriangle(4, 42, 42, 8, 80, 42);
    g.fillStyle(0xfff7f2);
    g.fillRect(4, 40, 76, 5);
    for (let x = 8; x < 78; x += 10) g.fillRect(x, 45, 5, 4);
    g.fillTriangle(30, 22, 42, 10, 54, 22);
    g.fillStyle(0x7a4520);
    g.fillRect(34, 60, 16, 24);
    g.fillStyle(0xfff7f2);
    g.fillRect(16, 54, 12, 12);
    g.fillRect(56, 54, 12, 12);
    g.fillStyle(0xffd34f);
    g.fillRect(18, 56, 8, 8);
    g.fillRect(58, 56, 8, 8);
    const gumdrops = [0xd6334a, 0x2f9e6b, 0x3f7fd6, 0xffd34f, 0x8f5bd6];
    gumdrops.forEach((color, i) => {
      g.fillStyle(color);
      g.fillRect(14 + i * 13, 32 - Math.abs(i - 2) * 8, 6, 5);
    });
    g.fillStyle(0xd6334a);
    g.fillRect(44, 70, 3, 3);
  });

  // The Snow King's Ice Palace: a cluster of glowing ice crystals.
  bake(scene, "ice-crystal", 48, 96, (g) => {
    g.fillStyle(0x9be8ff, 0.25);
    g.fillCircle(24, 52, 22);
    const spire = (cx: number, top: number, half: number, color: number) => {
      g.fillStyle(color);
      g.fillTriangle(cx - half, 96, cx, top, cx + half, 96);
      g.fillStyle(0xf4fbff, 0.7);
      g.fillTriangle(cx - half / 3, 92, cx, top + 10, cx, 92);
    };
    spire(12, 44, 9, 0x7cc8e8);
    spire(36, 36, 10, 0x6fb6e0);
    spire(24, 4, 12, 0xa8e4f7);
    g.fillStyle(0xffffff);
    g.fillRect(23, 16, 2, 2);
    g.fillRect(35, 50, 2, 2);
  });

  // Parallax layers are drawn in pale neutral tones so each level can tint them.
  bake(scene, "mountains", 512, 200, (g) => {
    const peaks: [number, number, number][] = [
      [60, 280, 150],
      [210, 320, 190],
      [360, 250, 130],
      [470, 300, 172],
    ];
    for (const offset of [-512, 0, 512]) {
      for (const [px, width, height] of peaks) {
        const x = px + offset;
        const top = 200 - height;
        g.fillStyle(0xdde8ef);
        g.fillTriangle(x - width / 2, 200, x, top, x + width / 2, 200);
        g.fillStyle(0xc3d2dc);
        g.fillTriangle(x, top, x + width / 2, 200, x + width * 0.12, 200);
        g.fillStyle(0xffffff);
        const cap = 0.3;
        g.fillTriangle(x - (width / 2) * cap, top + height * cap, x, top, x + (width / 2) * cap, top + height * cap);
      }
    }
  });

  bake(scene, "treeline", 512, 140, (g) => {
    g.fillStyle(0xe2ebe6);
    g.fillRect(0, 118, 512, 22);
    for (let index = 0; index < 20; index += 1) {
      const x = index * 25.6 + ((index * 7) % 5) * 3;
      const height = 62 + ((index * 37) % 50);
      for (const offset of [-512, 0, 512]) {
        drawPine(g, x + offset, 126, height, 0xe2ebe6, 0xffffff);
      }
    }
  });
}

/**
 * Re-bake the enemy snowman frames with the given eye colour. Call this on every
 * scene start after reading the current colourblind setting — `createTextures`
 * is a no-op on subsequent calls, so we need an explicit path to refresh these
 * CVD-aware sprites. The old texture is destroyed first so active sprites pick
 * up the new bytes on their next frame. (a11y #7)
 */
export function rebakeEnemyEyes(scene: Phaser.Scene, eyeColor: number): void {
  for (let frame = 0; frame < ENEMY_SNOWMAN_FRAMES.length; frame += 1) {
    const key = ENEMY_SNOWMAN_FRAMES[frame];
    if (scene.textures.exists(key)) scene.textures.remove(key);
    bake(scene, key, 44, 60, (g) => drawEnemySnowman(g, frame, eyeColor));
  }
}
