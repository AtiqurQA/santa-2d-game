# Save Christmas! — The Great Present Heist

A 2D side-scrolling Christmas runner built with Phaser 3, TypeScript, and Vite.

## Run locally

```sh
npm install
npm run dev
```

The elf runs on its own. Jump over pits and icicles, dodge the patrolling enemy snowmen (icy blue, with red eyes and an ice crown; the white smiling ones are just decoration) and shield-bearing toy soldiers, grab the presents, and reach Santa's sleigh at the end of each level. Stomp a toy soldier from above to defeat it; contact from the side still hurts. An enemy hit freezes the elf briefly; three hits cost a life. The bump counter carries across levels and resets when a life is lost.

## Controls

| Key | Action |
| --- | --- |
| **Space**, **W**, **↑**, or tap | Jump (hold for a higher jump) |
| **Shift** (or the on-screen **DASH** button) | Activate a collected peppermint dash |
| **→** / **D** | Speed up |
| **←** / **A** | Slow down (walk backwards during the Snow King fight) |
| **M** | Music on/off (remembered between visits) |
| **R** | Restart level from the last checkpoint |
| **P** / **Esc** (or the **II** button) | Pause / resume |
| **Q** while paused | Quit to title |
| **1–5** on the title screen | Start a new run or choose an unlocked level |

## Levels

1. **Christmas Village** — *Jingle Bells*
2. **Frosty Forest** — *Deck the Halls*
3. **North Pole at Night** — *We Wish You a Merry Christmas*
4. **Candy Cane Lane** — *Good King Wenceslas*
5. **The Snow King's Ice Palace** — *Joy to the World*, with the Snow King boss at the end

Each level is faster than the last. Collect gifts to earn up to three stars; collect at least half the gifts in a level to unlock the next stage.

Levels 1–3 each introduce one temporary power-up (level 4 brings back the cocoa and the dash, and level 5 the shield): the snowflake shield blocks one enemy hit, the peppermint dash can be saved and activated for a four-second speed burst, and hot cocoa grants one extra midair jump if used within eight seconds. The dash also has an on-screen button for touch play. The shield does not prevent damage from spikes or falling.

You get 3 shared lives for the whole run, shown as hearts. Falling into a pit, hitting an icicle, or taking three enemy hits costs one. When the hearts run out you're on your **last life** (a flashing LAST LIFE! warning) and still get one more try; losing that one is game over, and you start again from level 1. Change `START_LIVES` in `src/config.ts` to adjust.

**The Snow King** waits at the end of level 5 behind an ice wall. Jump on his head three times to melt the wall. During the fight the elf stops running on its own: hold → to run at him and ← to back up. Each stomp bounces you back so you can line up the next one. Touching his side, his snowballs or the falling icicles (red marks show where they'll land) counts as a hit, and bumping into him shoves you back.

Finishing level 5 plays an ending where the elf flies off in Santa's sleigh. Then a results screen shows your stars and gifts for each level, plus your score. A game over goes straight to the same results screen.

**Score:** 100 per gift, 500 per star, plus 1,000 per life left and a 2,000 bonus if you finish all five levels. The values are in `POINTS` in `src/progress.ts`.

## Code layout

- `src/levels.ts` — level data. Levels are lists of chunks (`run`, `gap`, `spikes`, `steps`, `island`, `high`) that `buildLevel` turns into ground, platforms, hazards, gifts, enemies and checkpoints. Add `snowmen`, `throwers` or `checkpoint` to a run chunk; exact enemy and gift placements use `spawns` (with an optional `patrol` distance). Enemies on a run chunk are kept clear of pit edges automatically. While `npm run dev` is running, the browser console warns (`[level check]`) about any enemy placed too close before or after a pit or spikes to get past fairly.
  To add a level, append a `LevelDef` to `LEVELS` (keep each `runSpeed` higher than the last, and every gap within a full jump at that speed). Give it a `song` from `SONGS` in `src/audio.ts` and a `theme` whose `decor` keys are textures from `src/textures.ts`. Put `boss: true` only on the final level. The title screen, unlocks, results screen and ending pick up the new count automatically, and `tests/levels.test.ts` checks the line-up.
- `src/entities/` — reusable `Elf`, patrolling and throwing snowmen, shielded stompable toy soldiers, three-stomp Snow King boss, projectile and checkpoint classes.
- `src/config.ts` — starting lives and movement tuning (gravity, jump, coyote time, jump buffer, boost/brake).
- `src/input.ts` — de-duplicates Phaser key events to keep toggles from firing twice.
- `src/progress.ts` — stars per level and the run score.
- `src/audio.ts` — Web Audio chiptune player and sound effects. The carols are public domain and written as note strings, e.g. `"E5/1 G5/0.5"`.
- `src/textures.ts` — all pixel art is drawn in code.
- `src/backdrop.ts` — sky, parallax mountains and trees, snowfall.
- `src/scenes/` — `TitleScene`, `LevelScene`, `SettingsScene` (game speed, reduced motion, colour-blind modes, audio captions, auto-jump, key bindings), `EndingScene` (sleigh cutscene) and `ResultsScene` (stars per level and score).

Create a production build with `npm run build`.

Run the unit tests once with `npm test`, or use `npm run test:watch` while developing. The suite covers level generation, enemy movement, boss stomps, snowball trajectories, and run scoring.

## 1.5-Day Sprint Plan

### Who owns what

To avoid merge conflicts, each person owns a dedicated set of files.

| Person | Role | Owned files |
|---|---|---|
| **Dev 1** | Player & Enemies | `src/entities/Elf.ts` · `src/entities/Snowman.ts` · `src/entities/SnowmanThrower.ts` · `src/entities/Snowball.ts` · `src/entities/Checkpoint.ts` |
| **Dev 2** | Levels & World | `src/scenes/*LevelScene.ts` |
| **Dev 3** *(dev + UX)* | State, HUD & Audio | `MenuScene.ts` · `UIScene.ts` · `GameOverScene.ts` · `Present.ts` |
| **UX Lead** | Design, Art & Playtesting | Figma file · `public/assets/` |

---

### 🗓 Day 1 — Morning

> **Goal:** foundation in place, scenes scaffolded, art direction locked.

#### 👤 Dev 1 — Player & Enemies
- **0–2h** · Extract player into `Elf.ts` class with idle / run / jump states
- **2–4h** · Build `Snowman.ts` — patrol AI, stompable, damages on contact

#### 👤 Dev 2 — Levels & World
- **0–2h** · Create `BaseLevelScene` abstract class; clean up current scene
- **2–4h** · Level 1 — parallax background, moving platform, hazard, end-of-level flag

#### 👤 Dev 3 — State, HUD & Audio
- **0–2h** · Scaffold `Menu`, `UI`, `GameOver` scenes wired into `main.ts`
- **2–4h** · HUD — lives, score, present counter via `GameState`

#### 🎨 UX Lead — Design & Art
- **0–2h** · Game design doc in Figma · lock palette + pixel scale
- **2–4h** · Mockup HUD, title and game over screens · start Santa sprite

> 🥪 **Lunch checkpoint** — merge to `main`, play the build together, log issues.

---

### 🗓 Day 1 — Afternoon

> **Goal:** core loop playable end-to-end (collect → fight → win).

#### 👤 Dev 1 — Player & Enemies
- **0–2h** · Damage + invincibility flash + respawn at checkpoints
- **2–4h** · Second enemy variant with a telegraphed, dodgeable snowball

#### 👤 Dev 2 — Levels & World
- **0–2h** · Level 2 (Toy Workshop) + level transitions
- **2–4h** · Spawn-point data arrays for enemies + collectibles

#### 👤 Dev 3 — State, HUD & Audio
- **0–2h** · `Present.ts` collectible + pause menu
- **2–4h** · Title screen, level select, game over w/ restart

#### 🎨 UX Lead — Design & Art
- **0–2h** · Finish sprites · source 1 music track + 4 SFX
- **2–4h** · Playtest both levels · log every friction point

> 🌙 **End-of-day checkpoint** — merge to `main`, everyone pulls latest.

---

### 🗓 Day 2 — Morning (final half-day)

> **Goal:** polish, audio, build, ship.

#### 👤 Dev 1 — Player & Enemies
- **0–2h** · Fix playtest items + add juice (squash, dust, flash, shake)
- **2–4h** · Pair with Dev 3 on final bug bash

#### 👤 Dev 2 — Levels & World
- **0–2h** · Fix level balance · add ending screen
- **2–4h** · Pair with UX on level tuning

#### 👤 Dev 3 — State, HUD & Audio
- **0–2h** · Wire audio + volume balance
- **2–4h** · Production build + GitHub Pages deploy

#### 🎨 UX Lead — Design & Art
- **0–2h** · Final art pass · record demo video
- **2–4h** · Lead team playtest · write "next week" doc

---

### 💡 Claude Code tips for the sprint

- 🎯 Pin each Claude session to owned files — e.g. *"Only edit files in `src/entities/`."*
- 💾 Commit every 30–45 min with a clear message
- 🔄 Pull `main` before every new Claude task
- 🗣 Share prompts that worked in team chat

---

### ✂️ Scope control

**Cut in this order if you fall behind:**
1. 2nd enemy variant
2. Pause menu
3. Level select / unlocks
4. Ending cutscene
5. Level 2 entirely *(polish Level 1 instead)*

**Never cut:** HUD · win & lose states · one working enemy · audio.
