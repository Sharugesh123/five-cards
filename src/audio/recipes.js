/* eslint-disable */
// ─────────────────────────────────────────────────────────────────────────────
// Sound recipes for 5 Cards — realistic card-table sounds, synthesised.
//
// Every recipe has the signature  (ctx, bus, t, r)
//   ctx  any BaseAudioContext (live or Offline, so recipes can be tested)
//   bus  the object from makeBus(ctx); recipes connect to bus.input
//   t    start time in seconds (ctx time)
//   r    random function returning [0,1) — adds natural variation
//
// No imports, no React, no globals: safe to render offline.
// ─────────────────────────────────────────────────────────────────────────────

const noiseCache = new WeakMap();

/** 2 seconds of deterministic white noise, shared per context. */
export function noiseBuf(ctx) {
  let b = noiseCache.get(ctx);
  if (!b) {
    const len = Math.floor(ctx.sampleRate * 2);
    b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    let s = 1337;
    for (let i = 0; i < len; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      d[i] = s / 2147483648 - 1;
    }
    noiseCache.set(ctx, b);
  }
  return b;
}

function roomIR(ctx, seconds) {
  const n = Math.floor(ctx.sampleRate * seconds);
  const b = ctx.createBuffer(2, n, ctx.sampleRate);
  let s = 99;
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    for (let i = 0; i < n; i++) {
      s = (Math.imul(s, 1103515245) + 12345) >>> 0;
      const rnd = s / 2147483648 - 1;
      d[i] = rnd * Math.pow(1 - i / n, 3.2);
    }
  }
  return b;
}

/**
 * Master bus: input → (dry + small room reverb) → compressor → master → output.
 * `wet` is the reverb amount.
 */
export function makeBus(ctx, { wet = 0.14, level = 0.55 } = {}) {
  const input = ctx.createGain();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -9;
  comp.knee.value = 12;
  comp.ratio.value = 2.5;
  comp.attack.value = 0.003;
  comp.release.value = 0.2;
  const master = ctx.createGain();
  master.gain.value = level;
  const conv = ctx.createConvolver();
  conv.buffer = roomIR(ctx, 0.6);
  const send = ctx.createGain();
  send.gain.value = wet;
  input.connect(comp);
  input.connect(send);
  send.connect(conv);
  conv.connect(comp);
  // final safety limiter so loud moments (game win) can never clip
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -3;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.001;
  limiter.release.value = 0.08;
  comp.connect(master);
  master.connect(limiter);
  limiter.connect(ctx.destination);
  return { input, master, ctx };
}

// ── building blocks ──────────────────────────────────────────────────────────

/** A shaped burst of filtered noise (the basis of every paper/felt sound). */
function nz(ctx, out, t, o) {
  const { dur = 0.1, gain = 0.3, attack = 0.003, bp, q = 1, sweep, hp, lp, off = 0 } = o;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf(ctx);
  let node = src;
  const chain = (type, f, Q) => {
    const fl = ctx.createBiquadFilter();
    fl.type = type;
    fl.frequency.value = f;
    if (Q != null) fl.Q.value = Q;
    node.connect(fl);
    node = fl;
    return fl;
  };
  if (hp) chain("highpass", hp, 0.7);
  if (bp || sweep) {
    const f = chain("bandpass", sweep ? sweep[0] : bp, q);
    if (sweep) {
      f.frequency.setValueAtTime(sweep[0], t);
      f.frequency.exponentialRampToValueAtTime(Math.max(40, sweep[1]), t + dur);
    }
  }
  if (lp) chain("lowpass", lp, 0.7);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(Math.max(0.0002, gain), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  node.connect(g);
  g.connect(out);
  src.start(t, Math.min(1.6, Math.max(0, off)));
  src.stop(t + dur + 0.03);
}

/** A pitched tone with an exponential decay (thumps, wood-block, bell partials). */
function tone(ctx, out, t, o) {
  const { f = 440, f2, type = "sine", gain = 0.2, attack = 0.004, dur = 0.3 } = o;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(f, t);
  if (f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(Math.max(0.0002, gain), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g);
  g.connect(out);
  osc.start(t);
  osc.stop(t + dur + 0.03);
}

/** Soft bell: fundamental plus inharmonic partials that die away faster. */
function bell(ctx, out, t, f, gain = 0.15, dur = 1.1) {
  [[1, 1, 1], [2.01, 0.38, 0.55], [3.02, 0.14, 0.35], [4.24, 0.06, 0.22]].forEach(([m, a, d]) =>
    tone(ctx, out, t, { f: f * m, gain: gain * a, attack: 0.004, dur: dur * d })
  );
}

// ── card sounds ──────────────────────────────────────────────────────────────

/** A card sliding across felt — the "thwip". v = volume scale. */
function slide(ctx, bus, t, r, v = 1) {
  const o = bus.input, k = 0.85 + 0.3 * r();
  nz(ctx, o, t, { dur: 0.11 + 0.03 * r(), gain: 0.8 * v * k, attack: 0.012, sweep: [3600 * k, 1500], q: 0.8, hp: 700, off: r() * 1.5 });
  nz(ctx, o, t + 0.01, { dur: 0.15, gain: 0.19 * v, attack: 0.03, hp: 300, lp: 2600, off: r() * 1.5 });
}

/** A card landing on the table: papery click + a short wooden thump. */
function place(ctx, bus, t, r, v = 1) {
  const o = bus.input, k = 0.9 + 0.2 * r();
  nz(ctx, o, t, { dur: 0.022, gain: 0.95 * v, attack: 0.0008, bp: 2300 * k, q: 1.1, hp: 900, off: r() * 1.5 });
  nz(ctx, o, t + 0.004, { dur: 0.014, gain: 0.38 * v, attack: 0.0006, bp: 5200, q: 1.2, off: r() * 1.5 });
  tone(ctx, o, t, { f: 170 * k, f2: 70, gain: 0.7 * v, attack: 0.002, dur: 0.09 });
}

/** Rapid card riffle (used by shuffle and the win flourish). */
function riffle(ctx, bus, t, r, n, total, v = 1) {
  const o = bus.input;
  nz(ctx, o, t, { dur: total + 0.1, gain: 0.13 * v, attack: total * 0.3, hp: 500, lp: 3400, off: r() * 1.5 });
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const at = t + total * u + (r() - 0.5) * 0.006;
    const swell = Math.sin(Math.PI * u);
    nz(ctx, o, Math.max(t, at), {
      dur: 0.012, attack: 0.0008, q: 1.4, hp: 1200,
      gain: (0.12 + 0.5 * swell) * (0.7 + 0.6 * r()) * v,
      bp: 2600 + 2800 * r(), off: r() * 1.5,
    });
  }
}

export const RECIPES = {
  // exposed building blocks (also handy for tests)
  slide(ctx, bus, t, r) { slide(ctx, bus, t, r, 1); },
  place(ctx, bus, t, r) { place(ctx, bus, t, r, 1); },

  /** Select / tap a card or button: a light paper tick. */
  tap(ctx, bus, t, r) {
    const o = bus.input, k = 0.9 + 0.2 * r();
    nz(ctx, o, t, { dur: 0.03, gain: 0.8, attack: 0.001, bp: 3000 * k, q: 2, hp: 1000, off: r() * 1.5 });
    tone(ctx, o, t, { f: 230 * k, f2: 120, gain: 0.2, attack: 0.002, dur: 0.05 });
  },

  /** Draw a card, then drop one: slide + landing. */
  swap(ctx, bus, t, r) {
    slide(ctx, bus, t, r, 0.9);
    place(ctx, bus, t + 0.15, r, 0.8);
    slide(ctx, bus, t + 0.17, r, 0.45);
  },

  /** Five cards flicked out one after another and landing on the table. */
  deal(ctx, bus, t, r) {
    for (let i = 0; i < 5; i++) {
      const at = t + i * 0.07;
      slide(ctx, bus, at, r, 0.7);
      place(ctx, bus, at + 0.26, r, 0.5);
    }
  },

  /** Riffle shuffle, bridge, and squaring the deck. ≈ 0.8s */
  shuffle(ctx, bus, t, r) {
    riffle(ctx, bus, t, r, 30, 0.5, 1);
    place(ctx, bus, t + 0.56, r, 0.9);
    place(ctx, bus, t + 0.74, r, 0.55);
  },

  /** Start of a round: shuffle, then deal. The deal begins at t + 0.8. */
  dealRound(ctx, bus, t, r) {
    RECIPES.shuffle(ctx, bus, t, r);
    RECIPES.deal(ctx, bus, t + 0.8, r);
  },

  /** Chat message: a soft wooden knock. */
  chat(ctx, bus, t, r) {
    const o = bus.input;
    tone(ctx, o, t, { f: 640, f2: 420, gain: 0.4, attack: 0.003, dur: 0.09 });
    nz(ctx, o, t, { dur: 0.02, gain: 0.3, attack: 0.001, bp: 2400, q: 1.5, off: r() * 1.5 });
  },

  /** It's your turn: two warm bell notes. */
  yourTurn(ctx, bus, t) {
    bell(ctx, bus.input, t, 659.25, 0.26, 0.95);
    bell(ctx, bus.input, t + 0.13, 880, 0.22, 0.95);
  },

  /** Last seconds of the turn timer: two dry wood-block ticks. */
  timerWarn(ctx, bus, t, r) {
    const o = bus.input;
    [0, 0.2].forEach((d) => {
      tone(ctx, o, t + d, { f: 1100, f2: 880, gain: 0.3, attack: 0.001, dur: 0.05 });
      nz(ctx, o, t + d, { dur: 0.02, gain: 0.3, attack: 0.001, bp: 3200, q: 2, off: r() * 1.5 });
    });
  },

  /** You won the round: flick + bright rising bells. */
  win(ctx, bus, t, r) {
    slide(ctx, bus, t, r, 0.6);
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => bell(ctx, bus.input, t + 0.05 + i * 0.1, f, 0.24, 1.0));
  },

  /** You won the game: card flourish, arpeggio and a held chord. */
  gameWin(ctx, bus, t, r) {
    riffle(ctx, bus, t, r, 22, 0.4, 0.9);
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => bell(ctx, bus.input, t + 0.3 + i * 0.09, f, 0.2, 1.1));
    [523.25, 659.25, 783.99].forEach((f) => bell(ctx, bus.input, t + 0.85, f, 0.18, 1.9));
    place(ctx, bus, t + 0.85, r, 0.7);
  },

  /** Wrong SHOW / lost the round: a heavy slap and a falling muted note. */
  fail(ctx, bus, t, r) {
    const o = bus.input;
    place(ctx, bus, t, r, 1);
    tone(ctx, o, t + 0.05, { f: 220, f2: 165, type: "triangle", gain: 0.24, attack: 0.01, dur: 0.5 });
    tone(ctx, o, t + 0.32, { f: 165, f2: 123, type: "triangle", gain: 0.24, attack: 0.01, dur: 0.6 });
  },

  /** A player is eliminated: low thud and a slow sinking tone. */
  eliminated(ctx, bus, t, r) {
    const o = bus.input;
    tone(ctx, o, t, { f: 110, f2: 46, gain: 0.34, attack: 0.005, dur: 1.0 });
    nz(ctx, o, t, { dur: 0.5, gain: 0.26, attack: 0.004, lp: 420, off: r() * 1.5 });
    slide(ctx, bus, t + 0.06, r, 0.5);
  },
};

// ── ambient music: a slow, warm pad with soft plucked notes ───────────────────

// Dmaj7 → Bm7 → Gmaj7 → A7sus4 (each lasts one "bar")
export const CHORDS = [
  [146.83, 220.0, 277.18, 369.99],
  [123.47, 185.0, 246.94, 369.99],
  [98.0, 196.0, 293.66, 369.99],
  [110.0, 220.0, 293.66, 329.63],
];
export const PLUCK_SCALE = [587.33, 659.25, 739.99, 880.0, 987.77, 1108.73]; // D major pentatonic-ish
export const BAR_SECONDS = 8;

/** Schedule one bar of pad + a few plucks. `dest` is the music gain node. */
export function scheduleBar(ctx, dest, t, barIndex, r) {
  const chord = CHORDS[barIndex % CHORDS.length];
  chord.forEach((f, i) => {
    [-4, 4].forEach((det) => {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? "sine" : "triangle";
      osc.frequency.value = f;
      osc.detune.value = det;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 900;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(i === 0 ? 0.2 : 0.1, t + 2.2);
      g.gain.setValueAtTime(i === 0 ? 0.2 : 0.1, t + BAR_SECONDS - 2.0);
      g.gain.linearRampToValueAtTime(0.0001, t + BAR_SECONDS + 1.5);
      osc.connect(lp);
      lp.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(t + BAR_SECONDS + 1.6);
    });
  });
  // sparse music-box plucks
  let pt = t + 1.2 + r() * 0.8;
  while (pt < t + BAR_SECONDS - 0.5) {
    const f = PLUCK_SCALE[Math.floor(r() * PLUCK_SCALE.length)];
    tone(ctx, dest, pt, { f, gain: 0.11, attack: 0.004, dur: 1.4 });
    tone(ctx, dest, pt, { f: f * 2.01, gain: 0.03, attack: 0.004, dur: 0.6 });
    pt += 1.6 + r() * 1.6;
  }
}
