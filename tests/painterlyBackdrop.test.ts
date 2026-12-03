import { describe, expect, it } from "vitest";
import { painterlyTextureKey } from "../src/painterlyKey";
import { LEVELS } from "../src/levels";

describe("painterlyTextureKey", () => {
  it("derives a stable key from the URL basename", () => {
    expect(painterlyTextureKey("/backdrops/l1-painterly.png")).toBe("backdrop-painterly-l1");
    expect(painterlyTextureKey("/backdrops/l5-painterly.png")).toBe("backdrop-painterly-l5");
    expect(painterlyTextureKey("/backdrops/ending-painterly.png")).toBe("backdrop-painterly-ending");
  });

  it("is case-insensitive on the suffix", () => {
    expect(painterlyTextureKey("/x/L2-PAINTERLY.PNG")).toBe("backdrop-painterly-L2");
  });

  it("falls back to 'default' when the URL has no filename", () => {
    expect(painterlyTextureKey("")).toBe("backdrop-painterly-default");
  });
});

describe("level painterly backdrops", () => {
  it("every shipping level has a painterlyBackdrop set", () => {
    for (const level of LEVELS) {
      expect(level.theme.painterlyBackdrop, `${level.name}`).toMatch(/backdrops\/.*-painterly\.png$/);
    }
  });

  it("uses relative paths so the images load on GitHub Pages", () => {
    // The live site is served from /santa-2d-game/, so "/backdrops/..." would point
    // at the domain root and 404 (the game then silently falls back to pixel art).
    for (const level of LEVELS) {
      expect(level.theme.painterlyBackdrop?.startsWith("/"), `${level.name}`).toBe(false);
    }
  });

  it("every level's painterly PNG derives a unique texture key", () => {
    // Prevents the "L1 painterly shows up on every level" class of bug where
    // all levels share one texture cache entry.
    const keys = LEVELS.map((l) => painterlyTextureKey(l.theme.painterlyBackdrop ?? ""));
    expect(new Set(keys).size).toBe(keys.length);
  });
});
