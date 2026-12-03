/**
 * Derive a stable Phaser texture key from a painterly backdrop URL.
 * Kept in its own module (free of the Phaser dependency) so unit tests
 * can import it without pulling in the browser-only Phaser runtime.
 *
 *   "/backdrops/l2-painterly.png" → "backdrop-painterly-l2"
 *   "/backdrops/ending-painterly.png" → "backdrop-painterly-ending"
 */
export function painterlyTextureKey(url: string): string {
  const base = url.split("/").pop()?.replace(/-painterly\.png$/i, "") ?? "default";
  return `backdrop-painterly-${base || "default"}`;
}
