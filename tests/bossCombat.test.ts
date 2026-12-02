import { describe, expect, it } from "vitest";
import { resolveBossStomp } from "../src/bossCombat";

describe("Snow King stomp damage", () => {
  it("takes three stomps to defeat and ignores further stomps", () => {
    let state = { hitsRemaining: 3, defeated: false };

    state = resolveBossStomp(state);
    expect(state).toEqual({ hitsRemaining: 2, defeated: false });
    state = resolveBossStomp(state);
    expect(state).toEqual({ hitsRemaining: 1, defeated: false });
    state = resolveBossStomp(state);
    expect(state).toEqual({ hitsRemaining: 0, defeated: true });
    expect(resolveBossStomp(state)).toBe(state);
  });
});
