import Phaser from "phaser";
import { GROUND_TOP, VIEW_HEIGHT, VIEW_WIDTH } from "./config";
import type { Backdrop } from "./backdrop";

/**
 * "Modern flat" backdrop — a procedural translation of Direction A from the
 * Figma background exploration (page 01 of the design file).
 *
 * The composition is drawn to a 1920×540 canvas texture once per scene start,
 * then used as a tile sprite for slow parallax drift. Crisp vector shapes,
 * no PNG weight, no AI cost. Pure Phaser 2D canvas API.
 *
 * Palette (direct from Figma page 00, Direction A):
 *   sky top     #f4c8d1 (dusty rose)
 *   sky bottom  #cfe6f0 (pale blue)
 *   far peaks   #dde7ee
 *   mid peaks   #a3b8c6
 *   snow cap    #ffffff
 *   pine        #2d5a3d
 *   snow floor  #f4fbff
 */

const TEXTURE_KEY = "backdrop-flat-modern-l1";
const TEX_WIDTH = 1920;
const TEX_HEIGHT = VIEW_HEIGHT;

function bakeTexture(scene: Phaser.Scene): string {
  if (scene.textures.exists(TEXTURE_KEY)) return TEXTURE_KEY;

  const texture = scene.textures.createCanvas(TEXTURE_KEY, TEX_WIDTH, TEX_HEIGHT);
  if (!texture) throw new Error("Could not create flat-modern canvas");
  const ctx = texture.getContext();

  const skyBottom = 460;

  // --- sky gradient ---------------------------------------------------------
  const sky = ctx.createLinearGradient(0, 0, 0, skyBottom);
  sky.addColorStop(0, "#f4c8d1");
  sky.addColorStop(1, "#cfe6f0");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, TEX_WIDTH, skyBottom);

  // --- clouds ---------------------------------------------------------------
  const cloud = (cx: number, cy: number, w: number, h: number, alpha = 0.6) => {
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  // Spread a handful of cloud clusters across the wide texture.
  for (const [cx, cy, w, h, a] of [
    [240, 105, 220, 42, 0.55],
    [300, 100, 130, 30, 0.55],
    [820, 150, 230, 48, 0.5],
    [880, 148, 140, 32, 0.5],
    [1380, 90, 260, 45, 0.55],
    [1440, 88, 150, 30, 0.55],
    [1760, 140, 200, 40, 0.5],
  ] as const) {
    cloud(cx, cy, w, h, a);
  }

  // --- mountains (3 layers, back to front) ----------------------------------
  const triangle = (cx: number, baseY: number, w: number, h: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, baseY);
    ctx.lineTo(cx, baseY - h);
    ctx.lineTo(cx + w / 2, baseY);
    ctx.closePath();
    ctx.fill();
  };

  // Distant peaks (lightest) — small, dense, repeating pattern
  for (let cx = 80; cx < TEX_WIDTH + 100; cx += 140) {
    const h = 110 + ((cx * 13) % 50);
    triangle(cx, 475, 260 + ((cx * 7) % 60), h, "#dde7ee");
  }
  // Mid peaks
  for (let cx = 180; cx < TEX_WIDTH + 100; cx += 260) {
    const h = 160 + ((cx * 11) % 60);
    triangle(cx, 478, 300 + ((cx * 5) % 70), h, "#c8d7e0");
  }
  // Foreground peaks (darker) with snow caps
  for (let cx = 120; cx < TEX_WIDTH + 100; cx += 320) {
    const h = 180 + ((cx * 17) % 50);
    const w = 320 + ((cx * 9) % 50);
    triangle(cx, 481, w, h, "#a3b8c6");
    // Snow cap, 30% of peak height
    const capH = Math.round(h * 0.3);
    const capW = Math.round(w * 0.3);
    triangle(cx, 481 - h + capH, capW, capH, "#ffffff");
  }

  // --- snow ground ----------------------------------------------------------
  ctx.fillStyle = "#f4fbff";
  ctx.fillRect(0, skyBottom, TEX_WIDTH, TEX_HEIGHT - skyBottom);

  // Snowdrift mounds on the ground
  for (let cx = 130; cx < TEX_WIDTH; cx += 310) {
    ctx.fillStyle = "#e0eef5";
    ctx.beginPath();
    ctx.ellipse(cx, 478, 55, 15, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // --- pine silhouette row (foreground parallax layer) ----------------------
  const pine = (cx: number, baseY: number, w: number, h: number) => {
    ctx.fillStyle = "#2d5a3d";
    // Simple triangle — same as the geometric pines in the Figma mockup.
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, baseY);
    ctx.lineTo(cx, baseY - h);
    ctx.lineTo(cx + w / 2, baseY);
    ctx.closePath();
    ctx.fill();
  };
  for (let cx = 40; cx < TEX_WIDTH; cx += 120) {
    pine(cx, 465, 50, 95);
  }

  texture.refresh();
  return TEXTURE_KEY;
}

export function createFlatModernBackdrop(
  scene: Phaser.Scene,
  flakeFactory: () => Backdrop | null,
): Backdrop {
  const key = bakeTexture(scene);

  // Static base image at depth -21 — covers the full viewport, doesn't scroll
  // (the gradient + distant layers barely benefit from parallax).
  scene.add.image(0, 0, key).setOrigin(0).setScrollFactor(0).setDepth(-21);

  // Foreground pine band uses the SAME baked image as a tile sprite that scrolls
  // horizontally for subtle depth. Depth -18 keeps it above the base image but
  // below gameplay sprites.
  const pines = scene.add
    .tileSprite(0, GROUND_TOP - 100, VIEW_WIDTH, 100, key)
    .setOrigin(0)
    .setScrollFactor(0)
    .setDepth(-18);
  // Only show the pine band (bottom 100 px of the baked texture).
  pines.tilePositionY = TEX_HEIGHT - 100;

  // Snow particles are a shared concern — let the caller provide them if they want.
  const snow = flakeFactory();

  return {
    update(scrollX, delta) {
      // Slow horizontal drift for the pine band only; the static base stays put.
      pines.tilePositionX = scrollX * 0.3;
      snow?.update(scrollX, delta);
    },
  };
}
