/**
 * Tiny chiptune engine built on the Web Audio API. Everything is synthesised,
 * so there are no audio files to load. The carols are all public domain.
 */

type Note = readonly [midi: number | null, beats: number];

interface Song {
  bpm: number;
  /** Semitones to shift the melody so it sits in a bright register. */
  leadShift: number;
  beatsPerBar: number;
  melody: Note[];
  bass: Note[];
}

const NOTE_INDEX: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Parses "E5/1 G5/0.5 -/1 | Bb4/2" into notes. Bars ("|") are just for reading. */
function seq(text: string): Note[] {
  return text
    .split(/\s+/)
    .filter((token) => token && token !== "|")
    .map((token) => {
      const [name, beats] = token.split("/");
      if (name === "-") return [null, Number(beats)] as const;
      const match = /^([A-G])(b|#)?(\d)$/.exec(name);
      if (!match) throw new Error(`Bad note: ${token}`);
      const accidental = match[2] === "#" ? 1 : match[2] === "b" ? -1 : 0;
      return [12 * (Number(match[3]) + 1) + NOTE_INDEX[match[1]] + accidental, Number(beats)] as const;
    });
}

/** Turns chord roots into an oom-pah bass line alternating root and fifth each beat. */
function bassLine(text: string): Note[] {
  return seq(text).flatMap(([root, beats]) =>
    Array.from({ length: beats }, (_, beat) =>
      root === null ? ([null, 1] as const) : ([beat % 2 === 0 ? root : root + 7, 1] as const),
    ),
  );
}

const DECK_LINE =
  "C5/1.5 Bb4/0.5 A4/1 G4/1 | F4/1 G4/1 A4/1 F4/1 | G4/0.5 A4/0.5 Bb4/0.5 G4/0.5 A4/1.5 G4/0.5 | F4/1 E4/1 F4/2";

const WENCESLAS_LINE = "G4/1 G4/1 G4/1 A4/1 | G4/1 G4/1 D4/2 | E4/1 D4/1 E4/1 F#4/1 | G4/2 G4/2";

const SONGS = {
  jingle: {
    bpm: 176,
    leadShift: 0,
    beatsPerBar: 4,
    melody: seq(`
      E5/1 E5/1 E5/2 | E5/1 E5/1 E5/2 | E5/1 G5/1 C5/1.5 D5/0.5 | E5/4 |
      F5/1 F5/1 F5/1.5 F5/0.5 | F5/1 E5/1 E5/1 E5/0.5 E5/0.5 | E5/1 D5/1 D5/1 E5/1 | D5/2 G5/2 |
      E5/1 E5/1 E5/2 | E5/1 E5/1 E5/2 | E5/1 G5/1 C5/1.5 D5/0.5 | E5/4 |
      F5/1 F5/1 F5/1.5 F5/0.5 | F5/1 E5/1 E5/1 E5/0.5 E5/0.5 | G5/1 G5/1 F5/1 D5/1 | C5/4`),
    bass: bassLine(
      "C3/4 C3/4 C3/4 C3/4 F2/4 C3/4 D3/4 G2/4 C3/4 C3/4 C3/4 C3/4 F2/4 C3/4 G2/4 C3/4",
    ),
  },
  deck: {
    bpm: 150,
    leadShift: 12,
    beatsPerBar: 4,
    melody: seq(`
      ${DECK_LINE} | ${DECK_LINE} |
      G4/1.5 A4/0.5 Bb4/1 G4/1 | A4/1.5 Bb4/0.5 C5/1 G4/1 |
      A4/0.5 B4/0.5 C5/1 D5/0.5 E5/0.5 F5/1 | E5/1 D5/1 C5/2 |
      C5/1.5 Bb4/0.5 A4/1 G4/1 | F4/1 G4/1 A4/1 F4/1 |
      D5/0.5 D5/0.5 D5/0.5 D5/0.5 C5/1.5 Bb4/0.5 | A4/1 G4/1 F4/2`),
    bass: bassLine(`
      F2/4 F2/4 C3/2 F2/2 C3/2 F2/2
      F2/4 F2/4 C3/2 F2/2 C3/2 F2/2
      C3/4 F2/2 C3/2 C3/4 G2/2 C3/2
      F2/4 F2/4 Bb2/2 C3/2 C3/2 F2/2`),
  },
  wish: {
    bpm: 160,
    leadShift: 0,
    beatsPerBar: 3,
    melody: seq(`
      G4/1 | C5/1 C5/0.5 D5/0.5 C5/0.5 B4/0.5 | A4/1 A4/1 A4/1 |
      D5/1 D5/0.5 E5/0.5 D5/0.5 C5/0.5 | B4/1 G4/1 G4/1 |
      E5/1 E5/0.5 F5/0.5 E5/0.5 D5/0.5 | C5/1 A4/1 G4/0.5 G4/0.5 |
      A4/1 D5/1 B4/1 | C5/2`),
    bass: bassLine("C3/1 C3/3 F2/3 D3/3 G2/3 E3/3 A2/3 F2/1 G2/2 C3/2"),
  },
  // Good King Wenceslas (Piae Cantiones, 1582).
  wenceslas: {
    bpm: 150,
    leadShift: 12,
    beatsPerBar: 4,
    melody: seq(`
      ${WENCESLAS_LINE} | ${WENCESLAS_LINE} |
      D5/1 C5/1 B4/1 A4/1 | B4/1 A4/1 G4/2 | E4/1 D4/1 E4/1 F#4/1 | G4/2 G4/2 |
      D4/1 D4/1 E4/1 F#4/1 | G4/1 G4/1 A4/2 | D5/1 C5/1 B4/1 A4/1 | G4/2 C5/2 | G4/4`),
    bass: bassLine(`
      G2/4 G2/2 D3/2 C3/2 D3/2 G2/4
      G2/4 G2/2 D3/2 C3/2 D3/2 G2/4
      G2/2 D3/2 G2/4 C3/2 D3/2 G2/4
      D3/4 G2/2 D3/2 G2/2 D3/2 G2/2 C3/2 G2/4`),
  },
  // Joy to the World (Lowell Mason's "Antioch", 1839), for the final level and the Snow King.
  joy: {
    bpm: 132,
    leadShift: 12,
    beatsPerBar: 2,
    melody: seq(`
      D5/1 C#5/0.75 B4/0.25 | A4/1.5 G4/0.5 | F#4/1 E4/1 | D4/1.5 A4/0.5 |
      B4/1.5 B4/0.5 | C#5/1.5 C#5/0.5 | D5/1.5 D5/0.5 |
      D5/0.5 C#5/0.5 B4/0.5 A4/0.5 | A4/0.75 G4/0.25 F#4/0.5 D5/0.5 |
      D5/0.5 C#5/0.5 B4/0.5 A4/0.5 | A4/0.75 G4/0.25 F#4/0.5 F#4/0.5 |
      F#4/0.5 F#4/0.5 F#4/0.5 F#4/0.25 G4/0.25 | A4/1.5 G4/0.25 F#4/0.25 |
      E4/0.5 E4/0.5 E4/0.5 E4/0.25 F#4/0.25 | G4/1.5 F#4/0.25 E4/0.25 |
      D4/0.5 D5/1 B4/0.5 | A4/0.75 G4/0.25 F#4/0.5 G4/0.5 | F#4/1 E4/1 | D4/2`),
    bass: bassLine(`
      D3/2 D3/2 G2/1 A2/1 D3/2 G2/2 A2/2 D3/2
      D3/2 A2/1 D3/1 D3/2 A2/1 D3/1
      D3/2 D3/2 A2/2 A2/2 D3/1 G2/1 D3/1 A2/1 A2/2 D3/2`),
  },
} satisfies Record<string, Song>;

export type SongId = keyof typeof SONGS;
export type Sfx = "jump" | "gift" | "hurt" | "win" | "go";

type Voice = "lead" | "bass" | "bell";

interface Track {
  notes: Note[];
  voice: Voice;
  shift: number;
  index: number;
  time: number;
}

const LOOKAHEAD = 0.15;
const MUTE_KEY = "save-christmas:music-off";

const frequency = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

class ChiptunePlayer {
  private ctx?: AudioContext;
  private musicBus?: GainNode;
  private sfxBus?: GainNode;
  private noise?: AudioBuffer;
  private tracks: Track[] = [];
  private secondsPerBeat = 0.5;
  private timer?: number;
  private current?: SongId;
  private wanted?: SongId;
  private musicOn = localStorage.getItem(MUTE_KEY) !== "1";
  private paused = false;

  constructor() {
    // Browsers only allow audio after a user gesture, so unlock on the first one.
    const unlock = () => this.unlock();
    window.addEventListener("keydown", unlock);
    window.addEventListener("pointerdown", unlock);
    document.addEventListener("visibilitychange", () => {
      if (!this.ctx) return;
      if (document.hidden) void this.ctx.suspend();
      else if (!this.paused) void this.ctx.resume();
    });
  }

  /** Freezes all sound (music mid-note included) while the game is paused. */
  setPaused(paused: boolean): void {
    this.paused = paused;
    if (!this.ctx) return;
    if (paused) void this.ctx.suspend();
    else if (!document.hidden) void this.ctx.resume();
  }

  get isMusicOn(): boolean {
    return this.musicOn;
  }

  /** Requests a song. It starts as soon as audio is unlocked; re-requesting the playing song is a no-op. */
  play(id: SongId): void {
    this.wanted = id;
    if (this.ctx && this.musicOn && this.current !== id) this.start(id);
  }

  toggleMusic(): boolean {
    this.musicOn = !this.musicOn;
    localStorage.setItem(MUTE_KEY, this.musicOn ? "0" : "1");
    if (!this.musicOn) this.stop();
    else if (this.wanted) this.play(this.wanted);
    return this.musicOn;
  }

  sfx(name: Sfx): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus) return;
    const t = ctx.currentTime + 0.005;
    switch (name) {
      case "jump":
        this.tone("square", 0.05, t, 0.13, 330, 680);
        break;
      case "gift":
        this.tone("square", 0.05, t, 0.07, frequency(83));
        this.tone("square", 0.05, t + 0.06, 0.14, frequency(88));
        break;
      case "hurt":
        this.tone("sawtooth", 0.06, t, 0.45, 440, 90);
        break;
      case "go":
        this.tone("square", 0.05, t, 0.1, frequency(72));
        this.tone("square", 0.05, t + 0.1, 0.2, frequency(79));
        break;
      case "win":
        [72, 76, 79, 84, 79, 84].forEach((midi, i) =>
          this.tone("square", 0.05, t + i * 0.1, i === 5 ? 0.5 : 0.11, frequency(midi)),
        );
        break;
    }
  }

  private unlock(): void {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      const master = this.ctx.createGain();
      master.gain.value = 0.8;
      master.connect(this.ctx.destination);

      // A gentle low-pass takes the harsh edge off the square waves.
      const soften = this.ctx.createBiquadFilter();
      soften.type = "lowpass";
      soften.frequency.value = 4200;
      soften.connect(master);

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.7;
      this.musicBus.connect(soften);
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.connect(master);

      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.2, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === "suspended" && !document.hidden && !this.paused) void this.ctx.resume();
    if (this.wanted && this.musicOn && this.current !== this.wanted) this.start(this.wanted);
  }

  private start(id: SongId): void {
    const ctx = this.ctx;
    if (!ctx) return;
    this.stop();
    const song: Song = SONGS[id];
    this.current = id;
    this.secondsPerBeat = 60 / song.bpm;
    const total = song.melody.reduce((sum, [, beats]) => sum + beats, 0);
    const bells: Note[] = Array.from({ length: total }, (_, beat) =>
      beat % song.beatsPerBar === 0 ? ([null, 1] as const) : ([1, 1] as const),
    );
    const startAt = ctx.currentTime + 0.1;
    this.tracks = [
      { notes: song.melody, voice: "lead", shift: song.leadShift, index: 0, time: startAt },
      { notes: song.bass, voice: "bass", shift: 0, index: 0, time: startAt },
      { notes: bells, voice: "bell", shift: 0, index: 0, time: startAt },
    ];
    this.timer = window.setInterval(() => this.schedule(), 25);
    this.schedule();
  }

  private stop(): void {
    window.clearInterval(this.timer);
    this.timer = undefined;
    this.tracks = [];
    this.current = undefined;
  }

  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running") return;
    // If the timer stalled (e.g. a background tab) jump everything forward together.
    const behind = ctx.currentTime - Math.min(...this.tracks.map((track) => track.time));
    if (behind > 0.25) for (const track of this.tracks) track.time += behind;

    for (const track of this.tracks) {
      while (track.time < ctx.currentTime + LOOKAHEAD) {
        const [midi, beats] = track.notes[track.index];
        const duration = beats * this.secondsPerBeat;
        if (midi !== null) this.playVoice(track.voice, midi + track.shift, track.time, duration);
        track.time += duration;
        track.index = (track.index + 1) % track.notes.length;
      }
    }
  }

  private playVoice(voice: Voice, midi: number, time: number, duration: number): void {
    const ctx = this.ctx!;
    if (voice === "bell") {
      const source = ctx.createBufferSource();
      source.buffer = this.noise!;
      const filter = ctx.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.value = 7000;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.05, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.07);
      source.connect(filter).connect(gain).connect(this.musicBus!);
      source.start(time);
      source.stop(time + 0.08);
      return;
    }
    const lead = voice === "lead";
    const osc = ctx.createOscillator();
    osc.type = lead ? "square" : "triangle";
    osc.frequency.value = frequency(midi);
    const gain = ctx.createGain();
    const peak = lead ? 0.045 : 0.13;
    const end = time + duration * (lead ? 0.9 : 0.75);
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.01);
    gain.gain.linearRampToValueAtTime(peak * 0.6, time + Math.min(0.12, duration / 2));
    gain.gain.linearRampToValueAtTime(0, end);
    osc.connect(gain).connect(this.musicBus!);
    osc.start(time);
    osc.stop(end + 0.02);
  }

  private tone(
    type: OscillatorType,
    volume: number,
    time: number,
    duration: number,
    from: number,
    to = from,
  ): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, time);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, time + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
    osc.connect(gain).connect(this.sfxBus!);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }
}

export const audio = new ChiptunePlayer();
