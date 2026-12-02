import Phaser from "phaser";

/**
 * Listens for a key press, running `action` once per real key press.
 *
 * Phaser re-dispatches every key event queued in the current frame whenever a new
 * one arrives, so two keys pressed within the same frame (or a key pressed while
 * another auto-repeats) can fire a handler twice. For toggles like pause or music
 * that would undo itself, so each DOM event is only handled once.
 */
export function onKey(
  keyboard: Phaser.Input.Keyboard.KeyboardPlugin,
  key: string,
  action: (event: KeyboardEvent) => void,
): void {
  keyboard.on(`keydown-${key}`, once(action));
}

function once(action: (event: KeyboardEvent) => void): (event: KeyboardEvent) => void {
  const handled = new WeakSet<KeyboardEvent>();
  return (event) => {
    if (handled.has(event)) return;
    handled.add(event);
    action(event);
  };
}
