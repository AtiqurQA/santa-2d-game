import { defineConfig } from "vite";

// "./" makes asset paths relative, so the game works when hosted at
// https://atiqurqa.github.io/santa-2d-game/ (a subfolder, not the site root).
export default defineConfig({
  base: "./",
});
