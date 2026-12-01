# Save Christmas! — The Great Present Heist

A 2D side-scrolling Christmas platformer built with Phaser 3, TypeScript, and Vite.

## Run locally

```sh
npm install
npm run dev
```

Use **A/D** or the **left/right arrow keys** to move, and **W**, **up**, or **Space** to jump. The current milestone is a movement test in Christmas Village, with a pixel-art elf, gravity, platform collisions, and a camera that follows the player.

Create a production build with `npm run build`.

## 1.5-Day Sprint Plan

### Who owns what

To avoid merge conflicts, each person owns a dedicated set of files.

| Person | Role | Owned files |
|---|---|---|
| **Dev 1** | Player & Enemies | `src/entities/Santa.ts` · `src/entities/Snowman.ts` |
| **Dev 2** | Levels & World | `src/scenes/*LevelScene.ts` |
| **Dev 3** *(dev + UX)* | State, HUD & Audio | `MenuScene.ts` · `UIScene.ts` · `GameOverScene.ts` · `Present.ts` |
| **UX Lead** | Design, Art & Playtesting | Figma file · `public/assets/` |

---

### 🗓 Day 1 — Morning

> **Goal:** foundation in place, scenes scaffolded, art direction locked.

#### 👤 Dev 1 — Player & Enemies
- **0–2h** · Extract player into `Santa.ts` class with idle / run / jump states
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
- **0–2h** · Damage + invincibility flash + respawn at checkpoint
- **2–4h** · Second enemy variant (snowball thrower or slippery ice)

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
