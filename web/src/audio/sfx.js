import { RECIPES, makeBus, scheduleBar, BAR_SECONDS } from "./recipes";

// ── Sound engine (Web Audio, no audio files) ──────────────────────────────────
// The sounds themselves live in ./recipes.js. This file only owns the
// AudioContext, mute state and the background-music scheduler.
export const SFX = (() => {
  let ctx = null;
  let bus = null;
  let muted = false;
  let sfxVol = 1, musicVol = 1;

  let musicOn = false;
  let musicBus = null;
  let musicGain = null;
  let musicTimer = null;
  let nextBar = 0;
  let barIdx = 0;

  function getCtx() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      bus = makeBus(ctx);
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function play(name) {
    if (muted || sfxVol <= 0) return;
    try {
      const c = getCtx();
      bus.master.gain.value = 0.55 * sfxVol;
      // A freshly created context needs ~0.1s before its compressor reaches full
      // level, so the very first sound is never scheduled earlier than 0.12s.
      RECIPES[name](c, bus, Math.max(c.currentTime + 0.02, 0.12), Math.random);
    } catch (_) {}
  }

  // one function per recipe: SFX.swap(), SFX.shuffle(), ...
  const sounds = {};
  Object.keys(RECIPES).forEach((name) => { sounds[name] = () => play(name); });

  function pump() {
    if (!musicOn || !ctx) return;
    while (nextBar < ctx.currentTime + 3) {
      scheduleBar(ctx, musicGain, nextBar, barIdx++, Math.random);
      nextBar += BAR_SECONDS;
    }
  }

  function startMusic() {
    if (muted || musicOn || musicVol <= 0) return;
    musicOn = true;
    try {
      const c = getCtx();
      if (!musicBus) musicBus = makeBus(c, { wet: 0.4, level: 0.85 });
      musicGain = c.createGain();
      musicGain.gain.setValueAtTime(0.0001, c.currentTime);
      musicGain.gain.linearRampToValueAtTime(0.1 * musicVol, c.currentTime + 2.5); // gentle fade-in
      musicGain.connect(musicBus.input);
      nextBar = c.currentTime + 0.1;
      barIdx = 0;
      pump();
      musicTimer = setInterval(pump, 1000);
    } catch (_) { musicOn = false; }
  }

  function stopMusic() {
    musicOn = false;
    clearInterval(musicTimer);
    musicTimer = null;
    const g = musicGain;
    musicGain = null;
    if (g && ctx) {
      try {
        g.gain.cancelScheduledValues(ctx.currentTime);
        g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), ctx.currentTime);
        g.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
        // anything already scheduled on this gain becomes silent once it is cut off
        setTimeout(() => { try { g.disconnect(); } catch (_) {} }, 600);
      } catch (_) {}
    }
  }

  function setMuted(m) {
    muted = m;
    if (m) stopMusic();
  }

  function setVolumes(sfx, music) {
    sfxVol = sfx; musicVol = music;
    if (musicGain && ctx) musicGain.gain.setTargetAtTime(0.1 * music, ctx.currentTime, 0.1);
    if (music <= 0) stopMusic();
  }

  return { ...sounds, startMusic, stopMusic, setMuted, setVolumes, isMuted: () => muted };
})();
