import Phaser from "phaser";
import { GROUND_TOP, VIEW_HEIGHT, VIEW_WIDTH } from "./config";
import type { Theme } from "./levels";
import { getSettings } from "./settings";
import { createFlatModernBackdrop } from "./flatModernBackdrop";

export interface Backdrop {
  /** Call every frame with the camera's horizontal scroll. */
  update(scrollX: number, delta: number): void;
}

interface Flake {
  image: Phaser.GameObjects.Image;
  fall: number;
  sway: number;
  phase: number;
}

const FLAKE_COUNT = 110;

/** Reduced motion respects both the system media query and the in-game toggle. */
function effectiveFlakeCount(): number {
  return getSettings().reducedMotion ? 0 : FLAKE_COUNT;
}

/**
 * Three visual styles are selectable via `?style=` in the URL for the
 * `feature/painterly-backgrounds` demo:
 *   ?style=pixel        → original procedural sky + mountains + treeline
 *   ?style=painterly    → AI-generated painterly PNG (default when available)
 *   ?style=flat-modern  → procedural modern-flat composition (Direction A port)
 * No param = painterly if the theme sets one, else pixel.
 */
type BackdropStyle = "pixel" | "painterly" | "flat-modern";
function getBackdropStyle(): BackdropStyle | null {
  if (typeof window === "undefined") return null;
  const raw = new URLSearchParams(window.location.search).get("style");
  if (raw === "pixel" || raw === "painterly" || raw === "flat-modern") return raw;
  return null;
}

/**
 * Snowflake particle factory, shared between all backdrop styles. Returns a
 * Backdrop wrapping just the flake update loop, or null if reduced motion is
 * on. The flat-modern backdrop calls this itself; the pixel + painterly path
 * inlines the flakes alongside its other state.
 */
function createSnowfall(scene: Phaser.Scene): Backdrop | null {
  const count = effectiveFlakeCount();
  if (count === 0) return null;
  const flakes: Flake[] = [];
  for (let index = 0; index < count; index += 1) {
    const nearness = Phaser.Math.FloatBetween(0, 1);
    const image = scene.add
      .image(Phaser.Math.Between(0, VIEW_WIDTH), Phaser.Math.Between(-20, VIEW_HEIGHT), "flake")
      .setScrollFactor(0.4 + nearness * 0.9)
      .setScale(0.35 + nearness * 0.75)
      .setAlpha(0.45 + nearness * 0.5)
      .setDepth(nearness > 0.75 ? 15 : -15);
    flakes.push({
      image,
      fall: 25 + nearness * 55,
      sway: 8 + nearness * 14,
      phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
    });
  }
  let elapsed = 0;
  return {
    update(scrollX, delta) {
      const dt = delta / 1000;
      elapsed += dt;
      for (const flake of flakes) {
        const { image } = flake;
        image.y += flake.fall * dt;
        image.x += Math.sin(elapsed * 1.3 + flake.phase) * flake.sway * dt;
        const screenX = image.x - scrollX * image.scrollFactorX;
        if (image.y > VIEW_HEIGHT + 8) {
          image.y = -8;
          image.x = scrollX * image.scrollFactorX + Phaser.Math.Between(0, VIEW_WIDTH);
        } else if (screenX < -10) {
          image.x += VIEW_WIDTH + 20;
        } else if (screenX > VIEW_WIDTH + 10) {
          image.x -= VIEW_WIDTH + 20;
        }
      }
    },
  };
}

/**
 * LevelScene preloads painterly backdrops under keys like `backdrop-painterly-0`.
 * We don't know the levelIndex in createBackdrop, so we look up any loaded
 * texture that matches the given URL suffix.
 */
function findPainterlyTexture(scene: Phaser.Scene, url: string | undefined): string | null {
  if (!url) return null;
  // The LevelScene preload registers keys as `backdrop-painterly-<levelIndex>`;
  // all loaded painterly keys are prefixed that way, and only one is active
  // per scene so we return the first one that matches.
  for (const key of scene.textures.getTextureKeys()) {
    if (key.startsWith("backdrop-painterly-") && scene.textures.exists(key)) {
      return key;
    }
  }
  return null;
}

function skyTexture(scene: Phaser.Scene, theme: Theme): string {
  const key = `sky-${theme.skyTop}-${theme.skyBottom}`;
  if (scene.textures.exists(key)) return key;

  const texture = scene.textures.createCanvas(key, VIEW_WIDTH, VIEW_HEIGHT);
  if (!texture) throw new Error("Could not create sky texture");
  const ctx = texture.getContext();
  const gradient = ctx.createLinearGradient(0, 0, 0, GROUND_TOP);
  gradient.addColorStop(0, theme.skyTop);
  gradient.addColorStop(1, theme.skyBottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  if (theme.aurora) {
    const bands: [string, number, number][] = [
      ["rgba(90, 255, 180, 0.16)", 120, 38],
      ["rgba(110, 200, 255, 0.12)", 160, 30],
      ["rgba(190, 120, 255, 0.08)", 95, 22],
    ];
    for (const [color, baseY, amplitude] of bands) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 34;
      ctx.beginPath();
      for (let x = -20; x <= VIEW_WIDTH + 20; x += 10) {
        const y = baseY + Math.sin(x / 130 + baseY) * amplitude + Math.sin(x / 47) * 6;
        if (x === -20) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  if (theme.stars) {
    for (let index = 0; index < 140; index += 1) {
      const x = (index * 211 + 37) % VIEW_WIDTH;
      const y = (index * 97 + 11) % 330;
      ctx.fillStyle = `rgba(255, 250, 230, ${0.35 + (index % 5) * 0.13})`;
      const size = index % 9 === 0 ? 3 : index % 3 === 0 ? 2 : 1;
      ctx.fillRect(x, y, size, size);
    }
    // Crescent moon: clip away an offset circle so the sky shows through.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.arc(806, 80, 27, 0, Math.PI * 2, true);
    ctx.clip("evenodd");
    ctx.fillStyle = "#fff8dc";
    ctx.beginPath();
    ctx.arc(820, 90, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  texture.refresh();
  return key;
}

export function createBackdrop(scene: Phaser.Scene, theme: Theme): Backdrop {
  // Resolve which style to use. URL param wins when valid; otherwise fall
  // through to the theme-driven default (painterly if available, else pixel).
  const override = getBackdropStyle();
  const painterlyTextureKey = findPainterlyTexture(scene, theme.painterlyBackdrop);
  const style: BackdropStyle =
    override ??
    (painterlyTextureKey ? "painterly" : "pixel");

  // --- Flat modern: fully procedural (Direction A port) ---------------------
  if (style === "flat-modern") {
    return createFlatModernBackdrop(scene, () => createSnowfall(scene));
  }

  // --- Painterly: AI-generated PNG, slow horizontal drift -------------------
  let mountains: Phaser.GameObjects.TileSprite | null = null;
  let trees: Phaser.GameObjects.TileSprite | null = null;
  let painterly: Phaser.GameObjects.TileSprite | null = null;

  if (style === "painterly" && painterlyTextureKey) {
    painterly = scene.add
      .tileSprite(0, 0, VIEW_WIDTH, GROUND_TOP, painterlyTextureKey)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(-20);
    const tex = scene.textures.get(painterlyTextureKey);
    const src = tex.getSourceImage() as HTMLImageElement;
    const scale = GROUND_TOP / src.height;
    painterly.setTileScale(scale, scale);
  } else {
    // --- Pixel: original procedural sky + mountains + treeline --------------
    scene.add.image(0, 0, skyTexture(scene, theme)).setOrigin(0).setScrollFactor(0).setDepth(-20);

    mountains = scene.add
      .tileSprite(0, GROUND_TOP - 210, VIEW_WIDTH, 200, "mountains")
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(-19)
      .setTint(theme.mountainTint);

    trees = scene.add
      .tileSprite(0, GROUND_TOP - 128, VIEW_WIDTH, 140, "treeline")
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(-18)
      .setTint(theme.treeTint);
  }

  const snow = createSnowfall(scene);

  return {
    update(scrollX, delta) {
      if (painterly) painterly.tilePositionX = scrollX * 0.18;
      if (mountains) mountains.tilePositionX = scrollX * 0.12;
      if (trees) trees.tilePositionX = scrollX * 0.35;
      snow?.update(scrollX, delta);
    },
  };
}
