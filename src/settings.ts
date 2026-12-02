/**
 * User-adjustable accessibility + gameplay settings.
 *
 * Persists to localStorage. Also respects the system `prefers-reduced-motion`
 * media query as the default when `reducedMotion` hasn't been explicitly set.
 */

export type SpeedOption = 0.5 | 0.75 | 1.0 | 1.25;
export type ColourblindMode = "off" | "deuteranopia" | "protanopia" | "tritanopia";
export type ActionKey = "jump" | "pause" | "music" | "restart" | "quit";

export interface Settings {
  /** Multiplier on level runSpeed. 1.0 is default. */
  speed: SpeedOption;
  /** Disables non-essential motion: snow particles, aurora, camera shake, hit tint flash. */
  reducedMotion: boolean;
  colourblind: ColourblindMode;
  /** Shows [hurt], [gift], [boss hit] captions when SFX fire. */
  audioCaptions: boolean;
  /** Auto-triggers a jump when the elf is close to an obstacle. */
  autoJump: boolean;
  /** Key bindings. Values are Phaser KeyboardEvent.code strings. */
  keys: Record<ActionKey, string>;
  /** Tracks whether the tutorial hint has been shown; persists across sessions. */
  tutorialSeen: boolean;
}

const STORAGE_KEY = "santa-settings-v1";

const DEFAULT_KEYS: Record<ActionKey, string> = {
  jump: "Space",
  pause: "KeyP",
  music: "KeyM",
  restart: "ShiftLeft+KeyR", // Shift+R by default (was R)
  quit: "KeyQ",
};

function systemPrefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function defaultSettings(): Settings {
  return {
    speed: 1.0,
    reducedMotion: systemPrefersReducedMotion(),
    colourblind: "off",
    audioCaptions: false,
    autoJump: false,
    keys: { ...DEFAULT_KEYS },
    tutorialSeen: false,
  };
}

let current: Settings = loadSettings();

function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultSettings();
    const parsed = JSON.parse(raw) as Partial<Settings>;
    const def = defaultSettings();
    return {
      speed: isSpeed(parsed.speed) ? parsed.speed : def.speed,
      reducedMotion: typeof parsed.reducedMotion === "boolean" ? parsed.reducedMotion : def.reducedMotion,
      colourblind: isCB(parsed.colourblind) ? parsed.colourblind : def.colourblind,
      audioCaptions: typeof parsed.audioCaptions === "boolean" ? parsed.audioCaptions : def.audioCaptions,
      autoJump: typeof parsed.autoJump === "boolean" ? parsed.autoJump : def.autoJump,
      keys: { ...def.keys, ...(parsed.keys ?? {}) },
      tutorialSeen: typeof parsed.tutorialSeen === "boolean" ? parsed.tutorialSeen : def.tutorialSeen,
    };
  } catch {
    return defaultSettings();
  }
}

function isSpeed(v: unknown): v is SpeedOption {
  return v === 0.5 || v === 0.75 || v === 1.0 || v === 1.25;
}
function isCB(v: unknown): v is ColourblindMode {
  return v === "off" || v === "deuteranopia" || v === "protanopia" || v === "tritanopia";
}

export function getSettings(): Readonly<Settings> {
  return current;
}

export function updateSettings(patch: Partial<Settings>): Settings {
  current = { ...current, ...patch, keys: { ...current.keys, ...(patch.keys ?? {}) } };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    /* localStorage can be disabled; settings fall back to in-memory only. */
  }
  return current;
}

export function resetSettings(): Settings {
  current = defaultSettings();
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
  return current;
}

// ---- Keybinding helpers ------------------------------------------------------

/** Match a `KeyboardEvent` against a stored binding like "Space" or "ShiftLeft+KeyR". */
export function matchesBinding(event: KeyboardEvent, binding: string): boolean {
  const parts = binding.split("+");
  const key = parts[parts.length - 1];
  const needShift = parts.includes("ShiftLeft") || parts.includes("ShiftRight");
  const needCtrl = parts.includes("ControlLeft") || parts.includes("ControlRight");
  if (event.code !== key) return false;
  if (needShift !== event.shiftKey) return false;
  if (needCtrl !== event.ctrlKey) return false;
  return true;
}

export function bindingLabel(binding: string): string {
  return binding
    .replace(/^Key/, "")
    .replace(/^Shift(Left|Right)\+/, "Shift+")
    .replace(/^Control(Left|Right)\+/, "Ctrl+")
    .replace(/Key([A-Z])/g, "$1")
    .replace("Space", "Space")
    .replace("ArrowUp", "↑")
    .replace("ArrowDown", "↓")
    .replace("ArrowLeft", "←")
    .replace("ArrowRight", "→")
    .replace("Escape", "Esc");
}

// ---- Accessibility helpers ---------------------------------------------------

/**
 * Announce a short message to screen readers via the ARIA live region.
 * No-op if the region is not present.
 */
export function announce(message: string): void {
  if (typeof document === "undefined") return;
  const el = document.getElementById("a11y-status");
  if (!el) return;
  el.textContent = ""; // force re-announce even if text is identical
  // Microtask delay so screen readers re-trigger
  setTimeout(() => {
    el.textContent = message;
  }, 50);
}

// ---- Colourblind-safe palette swaps -----------------------------------------

/**
 * Return a tint adjustment for a sprite given the current colourblind mode.
 * - enemy eyes default red (#ff2e45) → bright yellow for all three CVD types so the
 *   "hostile" signal is unambiguous.
 * - gift / sleigh / toy-soldier reds can stay since they're incidental, but we
 *   bump red saturation slightly for protanopia.
 */
export function enemyEyeTint(): number | null {
  if (current.colourblind === "off") return null;
  // Bright saturated yellow — reads for all three common deficiencies.
  return 0xffd34f;
}
