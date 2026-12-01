# Save Christmas! — The Great Present Heist

A 2D side-scrolling Christmas runner built with Phaser 3, TypeScript, and Vite.

## Run locally

```sh
npm install
npm run dev
```

The elf runs on its own. Jump over pits and icicles, dodge patrolling snowmen, grab the presents, and reach Santa's sleigh at the end of each level. A snowman bump knocks the elf back and grants a brief window of invulnerability.

| Key | Action |
| --- | --- |
| **Space**, **W**, **↑**, or tap | Jump (hold for a higher jump) |
| **→** / **D** | Speed up |
| **←** / **A** | Slow down |
| **M** | Music on/off (remembered between visits) |
| **R** | Restart level |
| **Esc** | Back to title |
| **1–3** on the title screen | Jump straight to a level |

## Levels

1. **Christmas Village** — *Jingle Bells*
2. **Frosty Forest** — *Deck the Halls*
3. **North Pole at Night** — *We Wish You a Merry Christmas*

Each level is faster than the last. Collect gifts to earn up to three stars.

## Code layout

- `src/levels.ts` — level data. Levels are lists of chunks (`run`, `gap`, `spikes`, `steps`, `island`, `high`) that `buildLevel` turns into ground, platforms, hazards, gifts and snowman patrols. Add `snowmen` to a run chunk to place patrollers.
- `src/config.ts` — movement tuning (gravity, jump, coyote time, jump buffer, boost/brake).
- `src/audio.ts` — Web Audio chiptune player and sound effects. The carols are public domain and written as note strings, e.g. `"E5/1 G5/0.5"`.
- `src/textures.ts` — all pixel art is drawn in code.
- `src/backdrop.ts` — sky, parallax mountains and trees, snowfall.
- `src/scenes/` — `TitleScene` and `LevelScene`.

Create a production build with `npm run build`.
