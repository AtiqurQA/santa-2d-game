import Phaser from "phaser";
import { audio } from "../audio";
import { createBackdrop, painterlyTextureKey, type Backdrop } from "../backdrop";
import {
  ACCELERATION,
  BOOST,
  BRAKE,
  COYOTE_TIME,
  GRAVITY,
  GROUND_DEPTH,
  GROUND_TOP,
  JUMP_BUFFER,
  JUMP_CUT,
  JUMP_SPEED,
  PRESENTS_REQUIRED_RATIO,
  START_LIVES,
  VIEW_HEIGHT,
  VIEW_WIDTH,
} from "../config";
import { Checkpoint } from "../entities/Checkpoint";
import { Elf } from "../entities/Elf";
import { Snowball } from "../entities/Snowball";
import { SnowmanBoss } from "../entities/SnowmanBoss";
import { SnowmanThrower } from "../entities/SnowmanThrower";
import { ToySoldier } from "../entities/ToySoldier";
import { onKey } from "../input";
import {
  activateDash as activatePeppermintDash,
  collectPowerUp as collectPowerUpState,
  consumeDoubleJump,
  consumeShield,
  createPowerUpState,
  isPowerUpKind,
  landsWithin,
  tickPowerUps,
  type LandingSurface,
  type PowerUpKind,
  type PowerUpState,
} from "../powerUps";
import { starsFor } from "../progress";
import { announce, enemyEyeTint, getSettings, matchesBinding, updateSettings } from "../settings";
import { LEVELS, buildLevel, type BuiltLevel, type LevelDef } from "../levels";
import {
  ELF_RUN_FRAMES,
  ENEMY_SNOWMAN_FRAMES,
  GIFT_KEYS,
  POWER_UP_TEXTURE_KEYS,
  createTextures,
  rebakeEnemyEyes,
} from "../textures";

type State = "intro" | "running" | "dead" | "finished";
type BossPhase =
  | "dormant"
  | "rest"
  | "charge-warning"
  | "charging"
  | "snowball-warning"
  | "volley"
  | "icicle-warning"
  | "recover"
  | "defeated";

/** Snow King stomp bounce: thrown back (left) and up, with no steering for a moment. */
const STOMP_KNOCKBACK_X = 400;
const STOMP_KNOCKBACK_Y = 470;
const STOMP_KNOCKBACK_TIME = 0.6;
/** Bumping into the king's side: a hit, plus a shove back so you aren't pinned against him. */
const BUMP_KNOCKBACK_X = 300;
const BUMP_KNOCKBACK_Y = 320;
const BUMP_KNOCKBACK_TIME = 0.45;
/** Speed multiplier for holding ← during the boss fight (negative = backwards). */
const BOSS_BACKWARDS = -0.7;
const MOVING_PLATFORM_SPEED = 40;

const HUD_STYLE: Phaser.Types.GameObjects.Text.TextStyle = {
  fontFamily: "Arial, Helvetica, sans-serif",
  fontSize: "16px",
  color: "#f5f7f2",
  stroke: "#102b3b",
  strokeThickness: 3,
};

export const RESULTS_KEY = "results";
export const LIVES_KEY = "lives";
/**
 * Lives count down the hearts: at 0 hearts the elf is on its last life and still
 * gets a retry. Dying on the last life ends the run and stores this value.
 */
export const RUN_OVER_LIVES = -1;
const ENEMY_HITS_KEY = "enemy-hits";

/** Resets the run: full lives and no gifts recorded. */
export function startRun(registry: Phaser.Data.DataManager): void {
  registry.set(RESULTS_KEY, []);
  registry.set(LIVES_KEY, START_LIVES);
  registry.set(ENEMY_HITS_KEY, 0);
}

export function getHighestUnlockedLevel(registry: Phaser.Data.DataManager): number {
  const results = registry.get(RESULTS_KEY) as number[] | undefined;
  let highestUnlocked = 0;
  for (let index = 0; index < LEVELS.length - 1; index += 1) {
    const required = Math.ceil(buildLevel(LEVELS[index]).gifts.length * PRESENTS_REQUIRED_RATIO);
    if ((results?.[index] ?? 0) < required) break;
    highestUnlocked = index + 1;
  }
  return highestUnlocked;
}

export class LevelScene extends Phaser.Scene {
  private levelIndex = 0;
  private def!: LevelDef;
  private layout!: BuiltLevel;
  private state: State = "intro";
  private paused = false;
  private lives = START_LIVES;
  /** True when this level was entered via "next level" rather than a fresh start. */
  private transitioned = false;

  /** Invisible physics body; `elf` is the sprite drawn on top so it can squash freely. */
  private player!: Phaser.Physics.Arcade.Sprite;
  private elf!: Elf;
  private snowmen!: Phaser.Physics.Arcade.Group;
  private toySoldiers: ToySoldier[] = [];
  private throwers: SnowmanThrower[] = [];
  private checkpoints: Checkpoint[] = [];
  private snowballs!: Phaser.Physics.Arcade.Group;
  private boss?: SnowmanBoss;
  private bossGate?: Phaser.GameObjects.Rectangle;
  private bossGateLabel?: Phaser.GameObjects.Text;
  private bossHealthBackground?: Phaser.GameObjects.Rectangle;
  private bossHealthFill?: Phaser.GameObjects.Rectangle;
  private bossHealthLabel?: Phaser.GameObjects.Text;
  private bossPhase: BossPhase = "dormant";
  private bossPhaseTimer = 0;
  private bossAttackIndex = 0;
  private bossShotsRemaining = 0;
  private bossShotTimer = 0;
  private bossStompCooldown = 0;
  /** Seconds left of a stomp bounce, during which the elf flies back without steering. */
  private knockback = 0;
  private checkpointX = 140;
  private backdrop!: Backdrop;
  private landDust!: Phaser.GameObjects.Particles.ParticleEmitter;
  private trail!: Phaser.GameObjects.Particles.ParticleEmitter;
  private sparkle!: Phaser.GameObjects.Particles.ParticleEmitter;
  private solids: Phaser.GameObjects.TileSprite[] = [];
  private movingPlatforms: Phaser.GameObjects.TileSprite[] = [];
  private spikes!: Phaser.Physics.Arcade.StaticGroup;
  private giftGroup!: Phaser.Physics.Arcade.StaticGroup;
  private powerUpGroup!: Phaser.Physics.Arcade.StaticGroup;
  private powerUpState: PowerUpState = createPowerUpState();

  private keys!: {
    left: Phaser.Input.Keyboard.Key[];
    right: Phaser.Input.Keyboard.Key[];
    jump: Phaser.Input.Keyboard.Key[];
  };
  private pointerHeld = false;

  private giftText!: Phaser.GameObjects.Text;
  private powerUpText!: Phaser.GameObjects.Text;
  private dashButton!: Phaser.GameObjects.Text;
  private shieldAura!: Phaser.GameObjects.Arc;
  private musicText!: Phaser.GameObjects.Text;
  private pauseButton!: Phaser.GameObjects.Text;
  private progressFill!: Phaser.GameObjects.Rectangle;
  private hearts: Phaser.GameObjects.Image[] = [];
  private pauseLayer?: Phaser.GameObjects.Container;
  /** What SPACE / tap does while an end-of-level or game-over panel is open. */
  private panelAction?: () => void;

  private gifts = 0;
  private enemyHits = 0;
  private coyote = 0;
  private jumpBuffer = 0;
  private rising = false;
  private wasGrounded = true;
  /** Current steering input, used to vary the dust trail's density. */
  private steeringMode: "boost" | "brake" | "normal" = "normal";
  private invulnerability = 0;
  private freezeTime = 0;
  private lifeLossPending = false;
  private enemyHitsText!: Phaser.GameObjects.Text;
  private captionText!: Phaser.GameObjects.Text;
  private tutorialHint?: Phaser.GameObjects.Text;

  constructor() {
    super("Level");
  }

  init(data: { level?: number; checkpointX?: number; transitioned?: boolean }): void {
    this.levelIndex = Phaser.Math.Clamp(data.level ?? 0, 0, LEVELS.length - 1);
    this.checkpointX = data.checkpointX ?? 140;
    this.transitioned = data.transitioned ?? false;
    this.def = LEVELS[this.levelIndex];
    this.layout = buildLevel(this.def);
    if (
      typeof this.registry.get(LIVES_KEY) !== "number" ||
      typeof this.registry.get(ENEMY_HITS_KEY) !== "number"
    ) {
      startRun(this.registry);
    }
    this.lives = this.registry.get(LIVES_KEY) as number;
    this.enemyHits = this.registry.get(ENEMY_HITS_KEY) as number;
    this.state = "intro";
    this.paused = false;
    this.pauseLayer = undefined;
    this.panelAction = undefined;
    this.hearts = [];
    this.gifts = 0;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.rising = false;
    this.wasGrounded = true;
    this.pointerHeld = false;
    this.invulnerability = 0;
    this.freezeTime = 0;
    this.lifeLossPending = false;
    this.powerUpState = createPowerUpState();
    this.boss = undefined;
    this.bossGate = undefined;
    this.bossGateLabel = undefined;
    this.bossHealthBackground = undefined;
    this.bossHealthFill = undefined;
    this.bossHealthLabel = undefined;
    this.bossPhase = "dormant";
    this.bossPhaseTimer = 0;
    this.bossAttackIndex = 0;
    this.bossShotsRemaining = 0;
    this.bossShotTimer = 0;
    this.bossStompCooldown = 0;
    this.knockback = 0;
  }

  preload(): void {
    // Load the painterly backdrop image if the current level has one (feature/painterly-backgrounds).
    // Phaser's loader is idempotent — safe to call every scene start.
    const backdrop = this.def?.theme.painterlyBackdrop;
    if (backdrop) {
      const key = painterlyTextureKey(backdrop);
      if (!this.textures.exists(key)) this.load.image(key, backdrop);
    }
  }

  create(): void {
    // Phaser keeps the clock and physics paused across restarts, so leaving a paused
    // game (Q / Esc) would otherwise freeze the next run before "GO!".
    this.time.paused = false;
    this.physics.resume();
    createTextures(this);
    // Apply colourblind preset (a11y #7): swap enemy eye colour if the user has
    // one of the CVD modes on. No-op when the setting is "off".
    const eyeTint = enemyEyeTint();
    if (eyeTint !== null) rebakeEnemyEyes(this, eyeTint);
    this.createAnimations();
    this.backdrop = createBackdrop(this, this.def.theme);
    this.createWorld();
    this.createPlayer();
    this.createEffects();
    this.createInput();
    this.createHud();

    const { width } = this.layout;
    this.physics.world.setBounds(0, 0, width, VIEW_HEIGHT + 200);
    this.physics.world.setBoundsCollision(true, true, false, false);
    const camera = this.cameras.main;
    camera.setBounds(0, 0, width, VIEW_HEIGHT);
    camera.startFollow(this.player, true, 0.12, 0.1, -220, 0);
    camera.fadeIn(350, 11, 29, 43);

    // Pause automatically when the window loses focus (e.g. alt-tab).
    this.game.events.on(Phaser.Core.Events.BLUR, this.onBlur);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.BLUR, this.onBlur);
      audio.setPaused(false);
    });

    audio.play(this.def.song);
    this.playIntro();
  }

  update(_time: number, delta: number): void {
    if (this.paused) return;

    const dt = Math.min(delta, 50) / 1000;
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const grounded = body.blocked.down || body.touching.down;
    this.invulnerability = Math.max(0, this.invulnerability - dt);
    this.freezeTime = Math.max(0, this.freezeTime - dt);
    this.bossStompCooldown = Math.max(0, this.bossStompCooldown - dt);
    this.updateSnowmen();
    this.toySoldiers.forEach((soldier) => soldier.updatePatrol());
    this.updateMovingPlatforms();

    if (this.lifeLossPending && this.freezeTime === 0) {
      this.lifeLossPending = false;
      this.die(false, true);
    }

    if (this.state === "running") {
      if (this.powerUpState.dashSeconds > 0 || this.powerUpState.doubleJumpSeconds > 0) {
        this.powerUpState = tickPowerUps(this.powerUpState, dt);
        this.updatePowerUpHud();
      }
      this.updateThrowers(dt);
      this.updateBoss(dt);
      this.cleanupSnowballs();
      if (this.freezeTime > 0) {
        body.setVelocity(0, 0);
        this.coyote = 0;
        this.jumpBuffer = 0;
        this.rising = false;
      } else if (this.knockback > 0) {
        this.knockback -= dt;
      } else {
        this.updateMovement(dt, body, grounded);
      }
      if (this.player.y > VIEW_HEIGHT + 60) this.die(false);
      if (
        this.player.x >= this.layout.goalX - 40 &&
        (!this.boss || this.boss.defeated)
      ) {
        this.finish();
      }
    } else if (this.state === "finished" || this.state === "intro") {
      body.setVelocityX(body.velocity.x * Math.exp(-dt * 6));
    }

    if (this.state !== "dead") this.updateElfVisual(body, grounded);

    // Make boost/slow visually clearer by changing dust emission rate only.
    if (this.state === "running") {
      const boosting = this.steeringMode === "boost";
      const braking = this.steeringMode === "brake";

      if (boosting) {
        this.trail.frequency = 30;   // more particles when boosting
      } else if (braking) {
        this.trail.frequency = 110;  // fewer particles when braking
      } else {
        this.trail.frequency = 70;   // default from createEffects
      }
    }

    if (grounded && !this.wasGrounded && this.state !== "dead") this.onLand();
    this.wasGrounded = grounded;

    this.backdrop.update(this.cameras.main.scrollX, delta);
    const progress = Phaser.Math.Clamp(this.player.x / this.layout.goalX, 0, 1);
    this.progressFill.width = 196 * progress;
  }

  // ---------------------------------------------------------------- movement

  private updateMovement(dt: number, body: Phaser.Physics.Arcade.Body, grounded: boolean): void {
    const isDown = (keys: Phaser.Input.Keyboard.Key[]) => keys.some((key) => key.isDown);
    const jumpHeld = isDown(this.keys.jump) || this.pointerHeld;

    const left = isDown(this.keys.left);
    const right = isDown(this.keys.right);
    this.steeringMode = left === right ? "normal" : right ? "boost" : "brake";

    // Apply the user's game-speed setting (a11y #2, WCAG 2.2.1).
    const speedMultiplier = getSettings().speed * (this.powerUpState.dashSeconds > 0 ? 1.7 : 1);

    if (this.inBossFight()) {
      // During the boss fight, stop auto-run: the elf is stationary unless the player steers.
      // Right moves forward, left moves backward (to line up stomps), nothing pressed = stand still.
      const target =
        left === right
          ? 0
          : right
            ? this.def.runSpeed * BOOST * speedMultiplier
            : this.def.runSpeed * BOSS_BACKWARDS * speedMultiplier;
      const blend = 1 - Math.exp(-ACCELERATION * dt);
      body.setVelocityX(Phaser.Math.Linear(body.velocity.x, target, blend));
    } else {
      // Constant run: ease toward the level's speed, faster or slower if steering.
      const multiplier = left === right ? 1 : right ? BOOST : BRAKE;
      const target = this.def.runSpeed * multiplier * speedMultiplier;
      const blend = 1 - Math.exp(-ACCELERATION * dt);
      body.setVelocityX(Phaser.Math.Linear(body.velocity.x, target, blend));
    }

    this.coyote = grounded ? COYOTE_TIME : this.coyote - dt;
    this.jumpBuffer -= dt;

    // Auto-jump assist (a11y #13): if enabled and the elf is approaching a gap or
    // a spike within ~0.6 s of travel, queue a jump automatically.
    if (getSettings().autoJump && grounded && this.jumpBuffer <= 0 && this.state === "running") {
      const elfX = this.elf.sprite.x;
      const vx = Math.max(body.velocity.x, this.def.runSpeed * 0.5);
      const lookahead = Math.max(120, vx * 0.55);
      const probeX = elfX + lookahead;
      const groundAtProbe = this.layout.ground.some((g) => probeX >= g.x && probeX <= g.x + g.w);
      const spikeAhead = this.layout.spikes.some((sx) => sx > elfX + 20 && sx < probeX);
      if (!groundAtProbe || spikeAhead) this.pressJump();
    }

    let jumped = this.jumpBuffer > 0 && this.coyote > 0;
    // A press just before touchdown stays buffered and becomes a normal jump on landing,
    // so only spend the hot-cocoa double jump when no landing is coming in time.
    if (!jumped && this.jumpBuffer > 0 && !this.landingWithin(body, this.jumpBuffer)) {
      const extraJump = consumeDoubleJump(this.powerUpState);
      if (extraJump.consumed) {
        this.powerUpState = extraJump.state;
        this.updatePowerUpHud();
        jumped = true;
      }
    }

    if (jumped) {
      body.setVelocityY(-JUMP_SPEED);
      this.jumpBuffer = 0;
      this.coyote = 0;
      this.rising = true;
      audio.sfx("jump");
      this.squash(0.78, 1.22);
    }

    // Letting go early gives a shorter hop.
    if (this.rising && (!jumpHeld || body.velocity.y >= 0)) {
      if (body.velocity.y < 0) body.setVelocityY(body.velocity.y * JUMP_CUT);
      this.rising = false;
    }
  }

  private landingWithin(body: Phaser.Physics.Arcade.Body, seconds: number): boolean {
    const surfaces: LandingSurface[] = [...this.solids, ...this.movingPlatforms].map((tile) => {
      const surface = tile.body as Phaser.Physics.Arcade.Body | Phaser.Physics.Arcade.StaticBody;
      return { left: surface.left, right: surface.right, top: surface.top, velocityY: surface.velocity.y };
    });
    const falling = {
      left: body.left,
      right: body.right,
      bottom: body.bottom,
      velocityX: body.velocity.x,
      velocityY: body.velocity.y,
    };
    return landsWithin(falling, surfaces, seconds, GRAVITY);
  }

  private updateElfVisual(body: Phaser.Physics.Arcade.Body, grounded: boolean): void {
    const speed = this.elf.updateVisual(
      body,
      grounded,
      this.def.runSpeed,
      this.freezeTime > 0,
      this.invulnerability,
    );
    this.trail.emitting = grounded && speed > 120;
    this.shieldAura
      .setPosition(this.elf.sprite.x, this.elf.sprite.y - 20)
      .setVisible(this.powerUpState.shieldAvailable);
  }

  private updateSnowmen(): void {
    for (const child of this.snowmen.getChildren()) {
      const snowman = child as Phaser.Physics.Arcade.Sprite;
      const body = snowman.body as Phaser.Physics.Arcade.Body;
      const previousDirection = snowman.getData("direction") as number;
      let direction = previousDirection;

      if (body.blocked.left || snowman.x <= (snowman.getData("left") as number)) direction = 1;
      else if (body.blocked.right || snowman.x >= (snowman.getData("right") as number)) direction = -1;

      snowman.setData("direction", direction);
      snowman.setVelocityX(direction * 55);
      snowman.setFlipX(direction < 0);
    }
  }

  private updateMovingPlatforms(): void {
    for (const tile of this.movingPlatforms) {
      const body = tile.body as Phaser.Physics.Arcade.Body;
      const top = tile.getData("top") as number;
      const bottom = tile.getData("bottom") as number;
      let direction = tile.getData("direction") as number;

      if (tile.y <= top) direction = 1;
      else if (tile.y >= bottom) direction = -1;

      tile.setData("direction", direction);
      body.setVelocityY(direction * MOVING_PLATFORM_SPEED);
    }
  }

  private onLand(): void {
    this.squash(1.25, 0.78);
    this.landDust.explode(8, this.elf.sprite.x, this.elf.sprite.y);
  }

  private squash(scaleX: number, scaleY: number): void {
    this.elf.squash(scaleX, scaleY);
  }

  // ------------------------------------------------------------------- pause

  private canPause(): boolean {
    return this.state === "intro" || this.state === "running";
  }

  private onBlur = (): void => {
    if (!this.paused && this.canPause()) this.setPaused(true);
  };

  private setPaused(paused: boolean): void {
    if (paused === this.paused || (paused && !this.canPause())) return;
    this.paused = paused;
    audio.setPaused(paused);

    const emitters = [this.landDust, this.trail, this.sparkle];
    if (paused) {
      this.physics.pause();
      this.tweens.pauseAll();
      this.time.paused = true;
      this.elf.sprite.anims.pause();
      emitters.forEach((emitter) => emitter.pause());
      this.pointerHeld = false;
      this.pauseLayer = this.createPauseLayer();
    } else {
      this.physics.resume();
      this.tweens.resumeAll();
      this.time.paused = false;
      this.elf.sprite.anims.resume();
      emitters.forEach((emitter) => emitter.resume());
      this.pauseLayer?.destroy();
      this.pauseLayer = undefined;
    }
    this.pauseButton.setText(paused ? "▶" : "II");
  }

  private createPauseLayer(): Phaser.GameObjects.Container {
    const text = (y: number, value: string, size: number, color: string) =>
      this.add
        .text(0, y, value, {
          fontFamily: "Arial, Helvetica, sans-serif",
          fontSize: `${size}px`,
          fontStyle: size > 22 ? "bold" : "normal",
          color,
          align: "center",
        })
        .setOrigin(0.5);
    return this.add
      .container(VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 10, [
        this.add.rectangle(0, 10, VIEW_WIDTH, VIEW_HEIGHT, 0x06121d, 0.62),
        this.add
          .graphics()
          .fillStyle(0x102e3e, 0.98)
          .fillRoundedRect(-210, -120, 420, 240, 22)
          .lineStyle(2, 0x8dd9c3, 0.72)
          .strokeRoundedRect(-210, -120, 420, 240, 22),
        text(-76, "PAUSED", 31, "#fff3d4"),
        text(-30, "P / Esc    Resume", 15, "#e1eeec"),
        text(-2, "M    Music on / off", 15, "#e1eeec"),
        text(26, "S    Settings and accessibility", 15, "#e1eeec"),
        text(54, "Q    Quit to title", 15, "#e1eeec"),
        text(91, "Tap the play button to continue", 12, "#a9c5c6"),
      ])
      .setScrollFactor(0)
      .setDepth(50);
  }

  // ------------------------------------------------------------------ events

  private collectGift(gift: Phaser.Physics.Arcade.Sprite): void {
    const body = gift.body as Phaser.Physics.Arcade.StaticBody;
    if (!body.enable || this.state === "dead") return;
    body.enable = false;
    this.gifts += 1;
    this.giftText.setText(`${this.gifts} / ${this.layout.gifts.length}`);
    this.tweens.add({ targets: this.giftText, scale: { from: 1.35, to: 1 }, duration: 200, ease: "Back.out" });
    this.sparkle.explode(10, gift.x, gift.y);
    audio.sfx("gift");
    this.showCaption("[gift]");
    announce(`Gift collected — ${this.gifts} of ${this.layout.gifts.length}.`);
    this.tweens.killTweensOf(gift);
    this.tweens.add({
      targets: gift,
      y: gift.y - 40,
      scale: 1.5,
      alpha: 0,
      duration: 320,
      ease: "Cubic.out",
      onComplete: () => gift.destroy(),
    });
  }

  private die(hitSpikes: boolean, frozenByEnemy = false): void {
    if (this.state !== "running") return;
    this.state = "dead";
    this.invulnerability = 0;
    this.freezeTime = 0;
    this.lifeLossPending = false;
    this.enemyHits = 0;
    this.registry.set(ENEMY_HITS_KEY, this.enemyHits);
    this.enemyHitsText.setText(`HITS ${this.enemyHits}/3`);
    if (!frozenByEnemy) audio.sfx("hurt");
    this.showCaption("[hurt]");
    const lastLife = this.lives <= 0;
    announce(
      lastLife
        ? "Out of lives. Game over."
        : this.lives === 1
          ? "Life lost. No hearts left: this is your last life."
          : `Life lost. ${this.lives - 1} lives remaining.`,
    );
    this.cameras.main.stopFollow();
    const reduceMotion = getSettings().reducedMotion;
    if (!reduceMotion) this.cameras.main.shake(220, 0.008); // a11y #5
    this.trail.emitting = false;
    this.elf.sprite.setAlpha(1).setTint(reduceMotion ? 0xffffff : 0xff8080).setTexture("elf-jump");
    this.elf.sprite.anims.stop();

    if (hitSpikes) {
      const body = this.player.body as Phaser.Physics.Arcade.Body;
      body.checkCollision.none = true;
      body.setVelocity(-140, -460);
      this.tweens.add({ targets: this.elf.sprite, angle: -200, duration: 900 });
    }

    if (lastLife) {
      this.lives = RUN_OVER_LIVES;
      this.registry.set(LIVES_KEY, this.lives);
      this.time.delayedCall(1000, () => this.showGameOver());
      return;
    }

    this.lives -= 1;
    this.registry.set(LIVES_KEY, this.lives);
    const lost = this.hearts[this.lives];
    if (lost) {
      this.tweens.add({ targets: lost, scale: { from: 1.8, to: 1 }, duration: 350, ease: "Back.out" });
      lost.setTint(0x31566a).setAlpha(0.6);
    }

    const livesMessage =
      this.lives === 0 ? "Last life!" : this.lives === 1 ? "1 life left" : `${this.lives} lives left`;
    this.banner(frozenByEnemy ? `Frozen solid! ${livesMessage}` : livesMessage, 0.9);
    this.time.delayedCall(1100, () =>
      this.fadeTo(() => this.scene.restart({ level: this.levelIndex, checkpointX: this.checkpointX })),
    );
  }

  private finish(): void {
    this.state = "finished";
    this.trail.emitting = false;
    audio.sfx("win");

    const results = (this.registry.get(RESULTS_KEY) as number[] | undefined) ?? [];
    results[this.levelIndex] = Math.max(results[this.levelIndex] ?? 0, this.gifts);
    this.registry.set(RESULTS_KEY, results);

    this.time.delayedCall(250, () => {
      (this.player.body as Phaser.Physics.Arcade.Body).setVelocityY(-420);
    });
    this.time.delayedCall(900, () => this.showResults());
  }

  private showResults(): void {
    const total = this.layout.gifts.length;
    const lines = [`Gifts collected: ${this.gifts} / ${total}`];
    const lastLevel = this.levelIndex === LEVELS.length - 1;
    const next = lastLevel
      ? () => this.scene.start("Ending")
      : () => this.scene.start("Level", { level: this.levelIndex + 1, transitioned: true });
    // Title shows the specific level that was just completed so progress is
    // unambiguous (previously just "Level complete!" which was confusing
    // mid-run on levels 2 and 3).
    const panelTitle = `Level ${this.levelIndex + 1} complete!`;
    this.showPanel(panelTitle, starsFor(this.gifts, total), lines, lastLevel ? "SPACE  continue" : "SPACE  next level", () =>
      this.fadeTo(next),
    );
  }

  /** Out of lives: show the run summary (stars so far and score). */
  private showGameOver(): void {
    this.banner("Game over", 1);
    this.time.delayedCall(1400, () =>
      this.fadeTo(() => this.scene.start("Results", { completed: false, reached: this.levelIndex })),
    );
  }

  private showPanel(title: string, stars: number | null, lines: string[], prompt: string, action: () => void): void {
    const depth = 40;
    this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0x06121d, 0.64).setOrigin(0).setScrollFactor(0).setDepth(depth);
    const card = this.add.container(VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 10).setScrollFactor(0).setDepth(depth + 1);
    const text = (y: number, value: string, size: number, color: string) =>
      this.add
        .text(0, y, value, {
          fontFamily: "Arial, Helvetica, sans-serif",
          fontSize: `${size}px`,
          fontStyle: size >= 24 ? "bold" : "normal",
          color,
          align: "center",
        })
        .setOrigin(0.5);
    const linesTop = stars === null ? -20 : 20;
    card.add([
      this.add
        .graphics()
        .fillStyle(0x102e3e, 0.98)
        .fillRoundedRect(-250, -125, 500, 250, 24)
        .lineStyle(2, 0x8dd9c3, 0.78)
        .strokeRoundedRect(-250, -125, 500, 250, 24),
      this.add.graphics().fillStyle(0xffd166, 1).fillRoundedRect(-38, -109, 76, 5, 3),
      text(-76, title, 28, "#fff3d4"),
      ...(stars === null ? [] : [text(-30, "★".repeat(stars) + "☆".repeat(3 - stars), 32, "#ffd166")]),
      ...lines.map((line, index) => text(linesTop + index * 26, line, 16, "#dce9e7")),
      text(84, prompt, 15, "#ffd166"),
      text(106, "Esc   title screen", 12, "#a9c5c6"),
    ]);
    card.setScale(0.7).setAlpha(0);
    this.tweens.add({ targets: card, scale: 1, alpha: 1, duration: 320, ease: "Back.out" });
    this.time.delayedCall(350, () => {
      this.panelAction = action;
    });
  }

  private runPanelAction(): void {
    const action = this.panelAction;
    this.panelAction = undefined;
    action?.();
  }

  private fadeTo(next: () => void): void {
    this.cameras.main.fadeOut(280, 11, 29, 43);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, next);
  }

  // ------------------------------------------------------------------- setup

  private createAnimations(): void {
    if (!this.anims.exists("snowman-enemy-walk")) {
      this.anims.create({
        key: "snowman-enemy-walk",
        frames: ENEMY_SNOWMAN_FRAMES.map((key) => ({ key })),
        frameRate: 4,
        repeat: -1,
      });
    }
    if (this.anims.exists("elf-run")) return;
    this.anims.create({
      key: "elf-run",
      frames: ELF_RUN_FRAMES.map((key) => ({ key })),
      frameRate: 12,
      repeat: -1,
    });
  }

  private createWorld(): void {
    const { layout } = this;

    this.add
      .rectangle(0, GROUND_TOP, layout.width, VIEW_HEIGHT - GROUND_TOP + 200, this.def.theme.pitColor)
      .setOrigin(0)
      .setDepth(-17);

    for (const { x, key } of layout.decor) {
      this.add.image(x, GROUND_TOP + 2, key).setOrigin(0.5, 1).setDepth(-5);
    }

    const solids: Phaser.GameObjects.TileSprite[] = [];
    for (const segment of layout.ground) {
      const ground = this.add
        .tileSprite(segment.x, GROUND_TOP, segment.w, GROUND_DEPTH, "ground")
        .setOrigin(0)
        .setDepth(2);
      ground.tilePositionX = segment.x;
      this.physics.add.existing(ground, true);
      solids.push(ground);
    }

    for (const platform of layout.platforms) {
      const tile = this.add.tileSprite(platform.x, platform.y, platform.w, 20, "snow-platform").setOrigin(0).setDepth(2);
      this.physics.add.existing(tile, true);
      // One-way: jump up through from below, land on top.
      const body = tile.body as Phaser.Physics.Arcade.StaticBody;
      body.checkCollision.down = false;
      body.checkCollision.left = false;
      body.checkCollision.right = false;
      solids.push(tile);
    }
    this.solids = solids;

    if (layout.bossX !== undefined) {
      this.boss = new SnowmanBoss(this, layout.bossX);
      this.bossGate = this.add
        // Full height so it can't be jumped (e.g. by standing on the king's head).
        .rectangle(layout.bossX + 150, GROUND_TOP / 2, 18, GROUND_TOP, 0x7ccfe8, 0.8)
        .setStrokeStyle(3, 0xf4fbff)
        .setDepth(6);
      this.physics.add.existing(this.bossGate, true);
      this.bossGateLabel = this.add
        .text(layout.bossX + 150, GROUND_TOP - 205, "JUMP ON HIS HEAD ×3 · HOLD ← TO BACK UP", {
          ...HUD_STYLE,
          fontSize: "12px",
          color: "#b9edff",
        })
        .setOrigin(0.5)
        .setDepth(6);
      this.add
        .text(layout.bossX, GROUND_TOP - 126, "SNOW KING", {
          ...HUD_STYLE,
          fontSize: "13px",
          color: "#ffe59a",
        })
        .setOrigin(0.5)
        .setDepth(6);
    }

    const movingPlatforms: Phaser.GameObjects.TileSprite[] = [];
    for (const spawn of layout.movingPlatforms) {
      const tile = this.add
        .tileSprite(spawn.x, spawn.bottom, spawn.w, 20, "snow-platform")
        .setOrigin(0)
        .setDepth(2);
      this.physics.add.existing(tile, false);
      // Dynamic but immovable: patrols between top/bottom, one-way like the static platforms.
      const body = tile.body as Phaser.Physics.Arcade.Body;
      body.setImmovable(true);
      body.setAllowGravity(false);
      body.checkCollision.down = false;
      body.checkCollision.left = false;
      body.checkCollision.right = false;
      tile.setData("top", spawn.top);
      tile.setData("bottom", spawn.bottom);
      tile.setData("direction", -1);
      body.setVelocityY(-MOVING_PLATFORM_SPEED);
      movingPlatforms.push(tile);
    }
    this.movingPlatforms = movingPlatforms;

    this.snowmen = this.physics.add.group();
    for (const spawn of layout.snowmen) {
      const snowman = this.snowmen.create(spawn.x, GROUND_TOP - 28, ENEMY_SNOWMAN_FRAMES[0]) as Phaser.Physics.Arcade.Sprite;
      snowman.setSize(26, 44).setOffset(9, 14);
      snowman.play("snowman-enemy-walk");
      // A frosty shimmer marks enemies apart from the decoration snowmen.
      this.add
        .particles(0, 0, "dust", {
          follow: snowman,
          followOffset: { x: 0, y: -6 },
          emitZone: { type: "random", source: new Phaser.Geom.Circle(0, 0, 22), quantity: 1 },
          speedY: { min: -30, max: -10 },
          lifespan: 600,
          scale: { start: 0.7, end: 0 },
          alpha: { start: 0.9, end: 0 },
          tint: 0x9fdcff,
          frequency: 110,
        })
        .setDepth(4);
      snowman.setCollideWorldBounds(true).setDepth(5);
      snowman.setData("left", spawn.left);
      snowman.setData("right", spawn.right);
      snowman.setData("direction", 1);
      snowman.setVelocityX(55);
    }
    this.physics.add.collider(this.snowmen, this.solids);
    this.physics.add.collider(this.snowmen, this.movingPlatforms);

    this.toySoldiers = layout.toySoldiers.map((spawn) => new ToySoldier(this, spawn));
    this.toySoldiers.forEach((soldier) => {
      this.physics.add.collider(soldier, this.solids);
      this.physics.add.collider(soldier, this.movingPlatforms);
    });

    this.throwers = layout.throwers.map(
      ({ x }) =>
        new SnowmanThrower(this, x, (startX, startY, targetX, targetY, velocityX, velocityY, grounded) =>
          this.launchSnowball(startX, startY, targetX, targetY, velocityX, velocityY, grounded),
        ),
    );
    this.checkpoints = layout.checkpoints.map(
      ({ x, respawnX }) => new Checkpoint(this, x, respawnX, respawnX === this.checkpointX),
    );
    this.snowballs = this.physics.add.group();

    this.spikes = this.physics.add.staticGroup();
    for (const x of layout.spikes) {
      const spike = this.spikes.create(x + 16, GROUND_TOP - 12, "spike") as Phaser.Physics.Arcade.Sprite;
      spike.setDepth(3);
      (spike.body as Phaser.Physics.Arcade.StaticBody).setSize(24, 14);
    }

    this.giftGroup = this.physics.add.staticGroup();
    layout.gifts.forEach(({ x, y }, index) => {
      const gift = this.giftGroup.create(x, y, GIFT_KEYS[index % GIFT_KEYS.length]) as Phaser.Physics.Arcade.Sprite;
      gift.setDepth(4);
      this.tweens.add({
        targets: gift,
        y: y - 5,
        duration: 650 + (index % 3) * 90,
        yoyo: true,
        repeat: -1,
        ease: "Sine.inOut",
        delay: (index * 70) % 600,
      });
    });

    this.powerUpGroup = this.physics.add.staticGroup();
    layout.powerUps.forEach(({ x, y, kind }) => {
      const powerUp = this.powerUpGroup.create(x, y, POWER_UP_TEXTURE_KEYS[kind]) as Phaser.Physics.Arcade.Sprite;
      powerUp.setDepth(4).setData("powerUpKind", kind);
      this.tweens.add({
        targets: powerUp,
        y: y - 6,
        duration: 540,
        yoyo: true,
        repeat: -1,
        ease: "Sine.inOut",
      });
    });

    this.add.image(layout.goalX + 40, GROUND_TOP + 2, "sleigh").setOrigin(0.5, 1).setDepth(1);
    this.add
      .text(layout.goalX + 40, GROUND_TOP - 104, "SANTA'S SLEIGH", { ...HUD_STYLE, fontSize: "13px" })
      .setOrigin(0.5)
      .setDepth(1);
  }

  private createPlayer(): void {
    this.elf = new Elf(this, this.checkpointX, GROUND_TOP);
    this.player = this.elf.physicsBody;

    this.physics.add.collider(this.player, this.solids);
    if (this.boss) {
      this.physics.add.collider(this.player, this.boss, () => this.handleBossContact());
    }
    if (this.bossGate) this.physics.add.collider(this.player, this.bossGate);
    this.physics.add.collider(this.player, this.movingPlatforms);
    this.physics.add.overlap(this.player, this.giftGroup, (_player, gift) =>
      this.collectGift(gift as Phaser.Physics.Arcade.Sprite),
    );
    this.physics.add.overlap(this.player, this.powerUpGroup, (_player, powerUp) =>
      this.collectPowerUp(powerUp as Phaser.Physics.Arcade.Sprite),
    );
    this.physics.add.overlap(this.player, this.spikes, () => this.die(true));
    this.snowmen.getChildren().forEach((snowman) =>
      this.physics.add.overlap(this.player, snowman, () => this.takeEnemyHit()),
    );
    this.toySoldiers.forEach((soldier) =>
      this.physics.add.collider(this.player, soldier, () => this.handleToySoldierContact(soldier)),
    );
    this.throwers.forEach((thrower) =>
      this.physics.add.overlap(this.player, thrower, () => this.takeEnemyHit()),
    );
    this.checkpoints.forEach((checkpoint) =>
      this.physics.add.overlap(this.player, checkpoint, () => this.activateCheckpoint(checkpoint)),
    );
    this.physics.add.overlap(this.player, this.snowballs, (_player, snowball) =>
      this.hitSnowball(snowball as Snowball),
    );
  }

  private takeEnemyHit(): void {
    if (this.state !== "running" || this.invulnerability > 0) return;

    const shield = consumeShield(this.powerUpState);
    if (shield.blocked) {
      this.powerUpState = shield.state;
      this.invulnerability = 1;
      this.updatePowerUpHud();
      this.sparkle.explode(12, this.elf.sprite.x, this.elf.sprite.y - 18);
      audio.sfx("gift");
      this.banner("SHIELD BLOCKED A HIT!", 0.35);
      return;
    }

    const body = this.player.body as Phaser.Physics.Arcade.Body;
    this.enemyHits += 1;
    this.registry.set(ENEMY_HITS_KEY, this.enemyHits);
    this.enemyHitsText.setText(`HITS ${this.enemyHits}/3`);
    this.invulnerability = 1;
    this.freezeTime = 0.65;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.rising = false;
    body.setVelocity(0, 0);
    audio.sfx("hurt");
    this.showCaption("[hit]");
    announce(`Enemy hit — ${this.enemyHits} of 3.`);

    if (this.enemyHits >= 3) this.lifeLossPending = true;
  }

  private collectPowerUp(powerUp: Phaser.Physics.Arcade.Sprite): void {
    const body = powerUp.body as Phaser.Physics.Arcade.StaticBody;
    if (!body.enable || this.state !== "running") return;

    const kind = powerUp.getData("powerUpKind");
    if (!isPowerUpKind(kind)) throw new Error(`Unknown power-up kind: ${String(kind)}`);

    body.enable = false;
    this.powerUpState = collectPowerUpState(this.powerUpState, kind);
    this.updatePowerUpHud();
    this.sparkle.explode(12, powerUp.x, powerUp.y);
    this.tweens.killTweensOf(powerUp);
    this.tweens.add({
      targets: powerUp,
      y: powerUp.y - 40,
      scale: 1.5,
      alpha: 0,
      duration: 320,
      ease: "Cubic.out",
      onComplete: () => powerUp.destroy(),
    });
    audio.sfx("gift");

    const message: Record<PowerUpKind, string> = {
      shield: "SNOWFLAKE SHIELD!",
      dash: "PEPPERMINT DASH — SHIFT!",
      "double-jump": "HOT COCOA: DOUBLE JUMP!",
    };
    this.banner(message[kind], 0.45);
  }

  private activateDash(): void {
    if (this.paused || this.state !== "running") return;

    const result = activatePeppermintDash(this.powerUpState);
    if (!result.activated) return;

    this.powerUpState = result.state;
    this.updatePowerUpHud();
    audio.sfx("jump");
    this.banner("PEPPERMINT DASH!", 0.35);
  }

  private handleToySoldierContact(soldier: ToySoldier): void {
    if (this.state !== "running" || !soldier.active) return;

    const playerBody = this.player.body as Phaser.Physics.Arcade.Body;
    const soldierBody = soldier.body as Phaser.Physics.Arcade.Body;
    const stompedFromAbove =
      (playerBody.blocked.down || playerBody.touching.down) && soldierBody.touching.up;

    if (!stompedFromAbove) {
      this.takeEnemyHit();
      return;
    }

    playerBody.setVelocityY(-420);
    soldier.defeat();
    this.squash(0.78, 1.22);
    audio.sfx("gift");
    this.banner("TOY SOLDIER DEFEATED!", 0.45);
  }

  private launchSnowball(
    x: number,
    y: number,
    targetX: number,
    targetY: number,
    playerVelocityX: number,
    playerVelocityY: number,
    playerGrounded: boolean,
  ): void {
    const snowball = new Snowball(
      this,
      x,
      y,
      targetX,
      targetY,
      playerVelocityX,
      playerVelocityY,
      playerGrounded,
    );
    this.snowballs.add(snowball, false);
  }

  private hitSnowball(snowball: Snowball): void {
    if (!snowball.active) return;
    snowball.destroy();
    this.takeEnemyHit();
  }

  private updateBoss(delta: number): void {
    const boss = this.boss;
    if (!boss || boss.defeated) return;

    if (this.bossPhase === "dormant") {
      if (this.player.x < boss.homeX - 440) return;
      this.bossPhase = "rest";
      this.bossPhaseTimer = 0.7;
      this.bossHealthLabel?.setVisible(true);
      this.bossHealthBackground?.setVisible(true);
      this.bossHealthFill?.setVisible(true);
      this.banner("THE SNOW KING!", 0.6);
    }

    boss.setFlipX(this.player.x < boss.x);
    switch (this.bossPhase) {
      case "rest":
        this.bossPhaseTimer -= delta;
        if (this.bossPhaseTimer <= 0) this.beginBossAttack();
        break;
      case "charge-warning":
        boss.setTint(Math.floor(this.bossPhaseTimer * 8) % 2 === 0 ? 0xff8291 : 0xffffff);
        this.bossPhaseTimer -= delta;
        if (this.bossPhaseTimer <= 0) {
          const direction = this.player.x < boss.x ? -1 : 1;
          boss.setFlipX(direction < 0);
          boss.setVelocityX(direction * 390);
          this.bossPhase = "charging";
          this.bossPhaseTimer = 0.58;
        }
        break;
      case "charging": {
        this.bossPhaseTimer -= delta;
        const reachedLimit =
          boss.x <= boss.homeX - 190 ||
          boss.x >= boss.homeX + 100 ||
          Math.abs(this.player.x - boss.x) < 56;
        if (this.bossPhaseTimer <= 0 || reachedLimit) {
          boss.setVelocityX(0);
          boss.clearTint();
          this.bossPhase = "recover";
          this.bossPhaseTimer = 0.55;
          this.bossAttackIndex += 1;
        }
        break;
      }
      case "snowball-warning":
        boss.setTint(Math.floor(this.bossPhaseTimer * 8) % 2 === 0 ? 0x84d8ff : 0xffffff);
        this.bossPhaseTimer -= delta;
        if (this.bossPhaseTimer <= 0) {
          boss.clearTint();
          this.bossPhase = "volley";
          this.bossShotsRemaining = 3;
          this.bossShotTimer = 0;
        }
        break;
      case "volley":
        this.bossShotTimer -= delta;
        if (this.bossShotTimer <= 0 && this.bossShotsRemaining > 0) {
          this.fireBossSnowball();
          this.bossShotsRemaining -= 1;
          this.bossShotTimer = 0.34;
          if (this.bossShotsRemaining === 0) {
            this.bossPhase = "recover";
            this.bossPhaseTimer = 0.55;
            this.bossAttackIndex += 1;
          }
        }
        break;
      case "icicle-warning":
        boss.setTint(Math.floor(this.bossPhaseTimer * 8) % 2 === 0 ? 0x84d8ff : 0xffffff);
        this.bossPhaseTimer -= delta;
        if (this.bossPhaseTimer <= 0) {
          boss.clearTint();
          this.dropBossIcicles();
          this.bossPhase = "recover";
          this.bossPhaseTimer = 0.65;
          this.bossAttackIndex += 1;
        }
        break;
      case "recover":
        boss.setVelocityX(0);
        boss.clearTint();
        this.bossPhaseTimer -= delta;
        if (this.bossPhaseTimer <= 0) {
          this.bossPhase = "rest";
          this.bossPhaseTimer = 0.35;
        }
        break;
      case "defeated":
        break;
    }
  }

  private inBossFight(): boolean {
    return !!this.boss && !this.boss.defeated && this.bossPhase !== "dormant";
  }

  private beginBossAttack(): void {
    switch (this.bossAttackIndex % 3) {
      case 0:
        this.bossPhase = "charge-warning";
        this.bossPhaseTimer = 0.58;
        break;
      case 1:
        this.bossPhase = "snowball-warning";
        this.bossPhaseTimer = 0.46;
        break;
      default:
        this.bossPhase = "icicle-warning";
        this.bossPhaseTimer = 0.62;
        break;
    }
  }

  private fireBossSnowball(): void {
    const boss = this.boss;
    if (!boss) return;

    const playerBody = this.player.body as Phaser.Physics.Arcade.Body;
    const direction = this.player.x < boss.x ? -1 : 1;
    this.launchSnowball(
      boss.x + direction * 38,
      GROUND_TOP - 58,
      this.player.x,
      playerBody.center.y,
      playerBody.velocity.x,
      playerBody.velocity.y,
      playerBody.blocked.down || playerBody.touching.down,
    );
  }

  private dropBossIcicles(): void {
    const playerBody = this.player.body as Phaser.Physics.Arcade.Body;
    const playerSpeed = Phaser.Math.Clamp(playerBody.velocity.x, -120, 180);

    for (let index = 0; index < 3; index += 1) {
      const fallDelay = 150 + index * 170;
      const impactTime = fallDelay / 1000 + 0.3;
      const targetX = Phaser.Math.Clamp(
        this.player.x + playerSpeed * impactTime,
        (this.boss?.homeX ?? this.player.x) - 190,
        (this.boss?.homeX ?? this.player.x) + 190,
      );
      const marker = this.add
        .rectangle(targetX, GROUND_TOP - 4, 34, 5, 0xff5d73, 0.95)
        .setDepth(4);
      this.tweens.add({ targets: marker, alpha: 0.2, duration: 100, yoyo: true, repeat: -1 });

      this.time.delayedCall(fallDelay, () => {
        marker.destroy();
        if (this.state !== "running" || this.boss?.defeated) return;

        const icicle = this.physics.add
          .sprite(targetX, GROUND_TOP - 210, "spike")
          .setFlipY(true)
          .setDepth(6);
        const icicleBody = icicle.body as Phaser.Physics.Arcade.Body;
        icicleBody.setAllowGravity(false).setSize(16, 20).setVelocityY(700);
        this.physics.add.overlap(this.player, icicle, () => {
          if (!icicle.active) return;
          icicle.destroy();
          this.takeEnemyHit();
        });
        this.physics.add.collider(icicle, this.solids, () => icicle.destroy());
        this.time.delayedCall(1500, () => icicle.destroy());
      });
    }
  }

  private handleBossContact(): void {
    const boss = this.boss;
    if (!boss || boss.defeated || this.state !== "running") return;

    const playerBody = this.player.body as Phaser.Physics.Arcade.Body;
    const bossBody = boss.body as Phaser.Physics.Arcade.Body;
    const stompedFromAbove =
      (playerBody.blocked.down || playerBody.touching.down) && bossBody.touching.up;

    // Only allow stomps when the king is in an active attack phase, not while
    // resting or dormant. This prevents three free hits before he ever moves.
    const canStompNow =
      this.bossStompCooldown === 0 &&
      this.bossPhase !== "rest" &&
      this.bossPhase !== "dormant" &&
      !boss.defeated;

    if (stompedFromAbove && canStompNow) {
      this.bossStompCooldown = 0.6;
      // Bounce back the way you came so you can run at him again. A forward bounce
      // used to drop the elf behind him, against the ice wall, out of reach.
      playerBody.setVelocity(-STOMP_KNOCKBACK_X, -STOMP_KNOCKBACK_Y);
      this.knockback = STOMP_KNOCKBACK_TIME;
      boss.setVelocityX(0);
      const hitsRemaining = boss.stomp();
      if (this.bossHealthFill) this.bossHealthFill.width = 224 * (hitsRemaining / 3);
      boss.setTint(hitsRemaining === 0 ? 0xffd34f : 0x9be8ff);
      audio.sfx("gift");

      if (hitsRemaining === 0) {
        this.bossPhase = "defeated";
        this.bossHealthLabel?.setText("SNOW KING DEFEATED — SLEIGH AHEAD");
        const gateBody = this.bossGate?.body as Phaser.Physics.Arcade.StaticBody | undefined;
        if (gateBody) gateBody.enable = false;
        if (this.bossGate) {
          this.tweens.add({
            targets: this.bossGate,
            y: this.bossGate.y - 42,
            alpha: 0,
            duration: 420,
            onComplete: () => this.bossGate?.destroy(),
          });
        }
        this.bossGateLabel?.destroy();
        this.banner("BOSS DEFEATED!", 0.55);
      } else {
        this.bossPhase = "recover";
        this.bossPhaseTimer = 0.6;
        this.bossAttackIndex += 1;
        this.time.delayedCall(220, () => {
          if (boss.active && !boss.defeated) boss.clearTint();
        });
        this.banner(`${hitsRemaining} STOMPS LEFT`, 0.3);
      }
      return;
    }

    const wasVulnerable = this.invulnerability === 0;
    this.takeEnemyHit();
    if (wasVulnerable && this.state === "running") {
      // Shove the elf back instead of freezing it in place against him, which used to
      // chain hits until a life was lost.
      this.freezeTime = 0;
      const away = this.player.x < boss.x ? -1 : 1;
      playerBody.setVelocity(away * BUMP_KNOCKBACK_X, -BUMP_KNOCKBACK_Y);
      this.knockback = BUMP_KNOCKBACK_TIME;
    }
  }

  private updateThrowers(delta: number): void {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    for (const thrower of this.throwers) {
      thrower.step(
        delta,
        this.player.x,
        body.center.y,
        body.velocity.x,
        body.velocity.y,
        body.blocked.down || body.touching.down,
      );
    }
  }

  private cleanupSnowballs(): void {
    const leftEdge = this.cameras.main.scrollX - 100;
    for (const child of this.snowballs.getChildren()) {
      const snowball = child as Snowball;
      if (snowball.active && (snowball.x < leftEdge || snowball.y > VIEW_HEIGHT + 100)) {
        snowball.destroy();
      }
    }
  }

  private activateCheckpoint(checkpoint: Checkpoint): void {
    if (this.state !== "running" || checkpoint.respawnX <= this.checkpointX) return;
    this.checkpointX = checkpoint.respawnX;
    this.checkpoints.forEach((item) => item.setActiveCheckpoint(item === checkpoint));
    audio.sfx("gift");
    this.banner("Checkpoint!", 0.45);
  }

  private createEffects(): void {
    this.landDust = this.add.particles(0, 0, "dust", {
      speed: { min: 30, max: 90 },
      angle: { min: 190, max: 350 },
      lifespan: 380,
      scale: { start: 1, end: 0 },
      alpha: { start: 0.9, end: 0 },
      gravityY: 250,
      emitting: false,
    });
    this.landDust.setDepth(7);

    this.trail = this.add.particles(0, 0, "dust", {
      speedX: { min: -90, max: -30 },
      speedY: { min: -50, max: -10 },
      lifespan: 300,
      scale: { start: 0.8, end: 0 },
      alpha: { start: 0.7, end: 0 },
      gravityY: 200,
      frequency: 70,
      follow: this.elf.sprite,
      followOffset: { x: -6, y: -2 },
      emitting: false,
    });
    this.trail.setDepth(5);

    this.sparkle = this.add.particles(0, 0, "sparkle", {
      speed: { min: 60, max: 170 },
      lifespan: 450,
      scale: { start: 1, end: 0 },
      rotate: { min: 0, max: 180 },
      gravityY: 120,
      emitting: false,
    });
    this.sparkle.setDepth(8);

    this.shieldAura = this.add
      .circle(0, 0, 26, 0x9be8ff, 0.12)
      .setStrokeStyle(3, 0xbdeaff, 0.95)
      .setDepth(5)
      .setVisible(false);
  }

  private createInput(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) throw new Error("Keyboard input is required to play.");
    const K = Phaser.Input.Keyboard.KeyCodes;
    const add = (...codes: number[]) => codes.map((code) => keyboard.addKey(code));
    this.keys = {
      left: add(K.LEFT, K.A),
      right: add(K.RIGHT, K.D),
      jump: add(K.SPACE, K.UP, K.W),
    };

    // Jump is event-driven so even a very quick tap (down and up within one frame) counts.
    // Space/W/Up/Enter are HARDCODED jump alternates so the game stays playable even
    // when a user has remapped their primary jump key to something unusual (a11y #11).
    for (const key of ["SPACE", "UP", "W", "ENTER"]) onKey(keyboard, key, () => this.pressJump());
    onKey(keyboard, "SHIFT", () => this.activateDash());
    // Esc is context-aware (pause while running, exit after a run ends) — kept hardcoded.
    onKey(keyboard, "ESC", () => {
      if (this.panelAction || this.state === "dead") this.scene.start("Title");
      else this.setPaused(!this.paused);
    });

    // All remappable actions go through settings bindings (a11y #8 Shift+R default,
    // #11 remappable). Phaser can re-dispatch events in a frame, so we dedupe by
    // event identity — same pattern as the once() helper in src/input.ts.
    const handledKey = new WeakSet<KeyboardEvent>();
    keyboard.on("keydown", (event: KeyboardEvent) => {
      if (handledKey.has(event)) return;
      handledKey.add(event);
      const keys = getSettings().keys;
      if (matchesBinding(event, keys.jump)) this.pressJump();
      else if (matchesBinding(event, keys.pause)) this.setPaused(!this.paused);
      else if (matchesBinding(event, keys.music)) this.toggleMusic();
      else if (matchesBinding(event, keys.quit)) {
        if (this.paused) this.scene.start("Title");
      } else if (matchesBinding(event, keys.restart)) {
        if (this.state === "running" && !this.paused) {
          this.scene.restart({ level: this.levelIndex, checkpointX: this.checkpointX });
        }
      } else if (event.code === "KeyS" && this.paused) {
        // Open Settings from the pause overlay (a11y #2). Returns to the
        // current level + checkpoint so progress isn't lost.
        this.scene.start("Settings", {
          returnTo: "Level",
          returnData: { level: this.levelIndex, checkpointX: this.checkpointX, transitioned: false },
        });
      }
    });

    // Tap or click to jump; hold for a higher jump. HUD buttons handle their own taps.
    this.input.on("pointerdown", (_pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (over.includes(this.pauseButton) || over.includes(this.musicText) || over.includes(this.dashButton)) return;
      this.pointerHeld = true;
      this.pressJump();
    });
    this.input.on("pointerup", () => {
      this.pointerHeld = false;
    });
  }

  /** Jump button (key or tap): continues past an end panel, or queues a jump while running. */
  private pressJump(): void {
    if (this.paused) return;
    if (this.panelAction) this.runPanelAction();
    else if (this.state === "running") this.jumpBuffer = JUMP_BUFFER;
    // First successful jump dismisses the tutorial hint and marks it seen so it
    // never appears again for this user (a11y #12).
    this.dismissTutorialHint();
  }

  private showTutorialHintIfNeeded(): void {
    if (getSettings().tutorialSeen) return;
    if (this.levelIndex !== 0) return;
    this.tutorialHint = this.add
      .text(VIEW_WIDTH / 2, 180, "TAP, CLICK OR PRESS SPACE TO JUMP", {
        fontFamily: "monospace",
        fontSize: "18px",
        color: "#fff8dc",
        stroke: "#b6534b",
        strokeThickness: 6,
        backgroundColor: "#00000088",
        padding: { x: 14, y: 8 },
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(55)
      .setAlpha(0);
    this.tweens.add({
      targets: this.tutorialHint,
      alpha: { from: 0, to: 1 },
      duration: 300,
      yoyo: false,
    });
    // Auto-fade after 6 s even if the player never jumps (e.g. died to a pit instead).
    this.time.delayedCall(6000, () => this.dismissTutorialHint());
  }

  private dismissTutorialHint(): void {
    if (!this.tutorialHint) return;
    const hint = this.tutorialHint;
    this.tutorialHint = undefined;
    updateSettings({ tutorialSeen: true });
    this.tweens.add({
      targets: hint,
      alpha: 0,
      duration: 300,
      onComplete: () => hint.destroy(),
    });
  }

  private toggleMusic(): void {
    this.musicText.setText(this.musicLabel(audio.toggleMusic()));
  }

  private musicLabel(on: boolean): string {
    return on ? "♪ ON" : "♪ OFF";
  }

  private createHud(): void {
    const hud = <T extends Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth>(object: T) =>
      object.setScrollFactor(0).setDepth(20);

    // Rounded HUD pills preserve contrast across the bright and dark level themes.
    const PILL_X = 10;
    const PAD_L = 16;
    const PAD_R = 20;
    const GAP = 16;
    const GIFT_ICON_W = 22 * 1.2; // image at scale 1.2
    const HEART_W = 15;
    const HEART_GAP = 4; // tighter internal gap between hearts; 16 only between groups

    const pill = (x: number, y: number, w: number, h: number) =>
      this.add
        .graphics()
        .setScrollFactor(0)
        .setDepth(19)
        .fillStyle(0x102b3b, 0.82)
        .fillRoundedRect(x, y, w, h, 14)
        .lineStyle(1, 0xd5f6e2, 0.24)
        .strokeRoundedRect(x, y, w, h, 14);

    // --- Gift pill: [ icon ] 16 [ text ]
    const giftIconX = PILL_X + PAD_L + GIFT_ICON_W / 2; // centre of icon (Phaser default origin 0.5)
    const giftTextX = PILL_X + PAD_L + GIFT_ICON_W + GAP; // text left edge (origin 0, 0.5)
    const giftPillW = PAD_L + GIFT_ICON_W + GAP + 56 + PAD_R; // reserves ~56 px for "40 / 41"
    pill(PILL_X, 12, giftPillW, 30); // y: 12–42

    hud(this.add.image(giftIconX, 28, "gift-0").setScale(1.2));
    this.giftText = hud(
      this.add.text(giftTextX, 28, `0 / ${this.layout.gifts.length}`, HUD_STYLE).setOrigin(0, 0.5),
    );

    // --- Lives pill: [ ❤ 4 ❤ 4 ❤ ] 16 [ BUMPS N/3 ]
    const heartsGroupW = START_LIVES * HEART_W + (START_LIVES - 1) * HEART_GAP;
    const heart0X = PILL_X + PAD_L + HEART_W / 2;
    const bumpsX = PILL_X + PAD_L + heartsGroupW + GAP;
    const livesPillW = PAD_L + heartsGroupW + GAP + 65 + PAD_R; // reserves ~65 px for "BUMPS N/3"
    pill(PILL_X, 46, livesPillW, 28); // y: 46–74, 4 px gap from gift pill above

    for (let index = 0; index < START_LIVES; index += 1) {
      const heart = hud(this.add.image(heart0X + index * (HEART_W + HEART_GAP), 60, "heart"));
      if (index >= this.lives) heart.setTint(0x31566a).setAlpha(0.6);
      this.hearts.push(heart);
    }
    // No hearts left: one more try before game over.
    if (this.lives === 0) {
      const warning = hud(
        this.add
          .text(PILL_X, 90, "LAST LIFE!", {
            ...HUD_STYLE,
            fontSize: "13px",
            color: "#fff5d9",
            backgroundColor: "#b6343f",
            padding: { x: 8, y: 4 },
          })
          .setOrigin(0, 0.5),
      );
      if (!getSettings().reducedMotion) {
        this.tweens.add({ targets: warning, alpha: 0.6, duration: 500, yoyo: true, repeat: -1 });
      }
    }
    this.enemyHitsText = hud(
      this.add
        .text(bumpsX, 60, `HITS ${this.enemyHits}/3`, { ...HUD_STYLE, fontSize: "13px" })
        .setOrigin(0, 0.5),
    );

    pill(VIEW_WIDTH / 2 - 136, 10, 272, 30);
    hud(
      this.add
        .text(VIEW_WIDTH / 2, 24, `LEVEL ${this.levelIndex + 1} · ${this.def.name.toUpperCase()}`, HUD_STYLE)
        .setOrigin(0.5),
    );
    hud(this.add.rectangle(VIEW_WIDTH / 2, 48, 200, 7, 0x173b4a).setStrokeStyle(1, 0xc3e6dc));
    this.progressFill = hud(this.add.rectangle(VIEW_WIDTH / 2 - 98, 48, 0, 3, 0xffd166).setOrigin(0, 0.5));

    if (this.boss) {
      this.bossHealthLabel = hud(
        this.add
          .text(VIEW_WIDTH / 2, 78, "SNOW KING", {
            ...HUD_STYLE,
            fontSize: "13px",
            color: "#b9edff",
          })
          .setOrigin(0.5)
          .setVisible(false),
      );
      this.bossHealthBackground = hud(
        this.add
          .rectangle(VIEW_WIDTH / 2, 98, 232, 12, 0x31566a)
          .setStrokeStyle(2, 0xfff8dc)
          .setVisible(false),
      );
      this.bossHealthFill = hud(
        this.add.rectangle(VIEW_WIDTH / 2 - 112, 98, 224, 8, 0xd6334a).setOrigin(0, 0.5).setVisible(false),
      );
    }

    const button = (x: number, label: string, onTap: () => void) => {
      const btn = this.add
        .text(x, 28, label, {
          ...HUD_STYLE,
          fontSize: "14px",
          backgroundColor: "#31566a",
          padding: { x: 8, y: 4 },
        })
        .setOrigin(1, 0.5);
      // Expand the hit area to ≥ 44×44 CSS px without growing the visible chrome,
      // meeting WCAG 2.5.5 target size (a11y #9).
      const padX = Math.max(0, (44 - btn.width) / 2);
      const padY = Math.max(0, (44 - btn.height) / 2);
      btn.setInteractive(
        new Phaser.Geom.Rectangle(-padX, -padY, btn.width + padX * 2, btn.height + padY * 2),
        Phaser.Geom.Rectangle.Contains,
      );
      btn.input!.cursor = "pointer";
      btn.on("pointerdown", onTap);
      return hud(btn);
    };
    this.pauseButton = button(VIEW_WIDTH - 16, "II", () => this.setPaused(!this.paused));
    this.musicText = button(VIEW_WIDTH - 60, this.musicLabel(audio.isMusicOn), () => this.toggleMusic());
    this.powerUpText = hud(
      this.add
        .text(VIEW_WIDTH - 18, 60, "", { ...HUD_STYLE, fontSize: "13px", color: "#bdeaff" })
        .setOrigin(1, 0.5),
    );
    this.dashButton = hud(
      this.add
        .text(VIEW_WIDTH - 18, VIEW_HEIGHT - 28, "DASH", {
          ...HUD_STYLE,
          fontSize: "14px",
          backgroundColor: "#31566a",
          padding: { x: 10, y: 7 },
        })
        .setOrigin(1, 0.5)
        .setInteractive({ useHandCursor: true })
        .on("pointerdown", () => this.activateDash()),
    )
      .setVisible(false)
      .setDepth(60);
    // Keep HUD buttons above the pause overlay so they stay tappable.
    this.pauseButton.setDepth(60);
    this.musicText.setDepth(60);

    // SFX captions overlay — hidden by default; appears briefly when a sound fires
    // and the "audio captions" setting is on (a11y #10).
    this.captionText = hud(
      this.add
        .text(VIEW_WIDTH - 24, VIEW_HEIGHT - 22, "", {
          ...HUD_STYLE,
          fontSize: "14px",
          color: "#ffd34f",
        })
        .setOrigin(1, 1)
        .setAlpha(0),
    );
    this.captionText.setDepth(60);
    this.updatePowerUpHud();
  }

  private updatePowerUpHud(): void {
    const state = this.powerUpState;
    const label = state.shieldAvailable
      ? "SNOWFLAKE SHIELD"
      : state.dashAvailable
        ? "PEPPERMINT DASH · SHIFT"
        : state.dashSeconds > 0
          ? `DASH ${Math.ceil(state.dashSeconds)}s`
          : state.doubleJumpAvailable
            ? `COCOA DOUBLE JUMP ${Math.ceil(state.doubleJumpSeconds)}s`
            : "";
    this.powerUpText.setText(label);
    this.shieldAura
      .setPosition(this.elf.sprite.x, this.elf.sprite.y - 20)
      .setVisible(state.shieldAvailable);

    const dashReady = state.dashAvailable || state.dashSeconds > 0;
    this.dashButton.setVisible(dashReady);
    if (dashReady) {
      this.dashButton.setText(state.dashSeconds > 0 ? `DASH ${Math.ceil(state.dashSeconds)}s` : "DASH");
    }
  }

  private showCaption(text: string): void {
    if (!getSettings().audioCaptions) return;
    if (!this.captionText) return;
    this.tweens.killTweensOf(this.captionText);
    this.captionText.setText(text).setAlpha(1);
    this.tweens.add({
      targets: this.captionText,
      alpha: { from: 1, to: 0 },
      duration: 1100,
      ease: "Cubic.out",
    });
  }

  private banner(message: string, holdSeconds: number): void {
    const text = this.add
      .text(VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 60, message, {
        ...HUD_STYLE,
        fontSize: "40px",
        strokeThickness: 8,
        stroke: "#b6534b",
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(25)
      .setScale(0.6)
      .setAlpha(0);
    this.tweens.chain({
      targets: text,
      tweens: [
        { scale: 1, alpha: 1, duration: 220, ease: "Back.out" },
        { alpha: 0, y: text.y - 30, duration: 250, delay: holdSeconds * 1000 },
      ],
      onComplete: () => text.destroy(),
    });
  }

  private playIntro(): void {
    const start = () => {
      this.banner(this.def.name, 0.7);
      this.time.delayedCall(1100, () => {
        this.banner("GO!", 0.25);
        audio.sfx("go");
        this.state = "running";
        this.showTutorialHintIfNeeded();
      });
    };
    if (this.transitioned) this.showTransitionCard(start);
    else start();
  }

  /** Shown only when moving straight from one level into the next (not a fresh start). */
  private showTransitionCard(onDone: () => void): void {
    const depth = 40;
    const text = (y: number, value: string, size: number, color: string) =>
      this.add
        .text(0, y, value, { fontFamily: "monospace", fontSize: `${size}px`, color, align: "center" })
        .setOrigin(0.5);
    const dim = this.add
      .rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0x0b1d2b, 0.45)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(depth);
    const card = this.add.container(VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 10).setScrollFactor(0).setDepth(depth + 1);
    card.add([
      this.add.rectangle(0, 0, 440, 190, 0xfff5d9).setStrokeStyle(5, 0x31566a),
      text(-46, `LEVEL ${this.levelIndex + 1} OF ${LEVELS.length}`, 16, "#6a8592"),
      text(-10, this.def.name.toUpperCase(), 28, "#b6534b").setFontStyle("bold"),
      text(46, "Get ready!", 17, "#274c5b"),
    ]);
    card.setScale(0.7).setAlpha(0);
    this.tweens.add({ targets: card, scale: 1, alpha: 1, duration: 320, ease: "Back.out" });
    this.time.delayedCall(1100, () => {
      this.tweens.add({
        targets: [card, dim],
        alpha: 0,
        duration: 250,
        onComplete: () => {
          card.destroy();
          dim.destroy();
          onDone();
        },
      });
    });
  }
}
