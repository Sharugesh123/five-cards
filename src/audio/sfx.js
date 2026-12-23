import { RECIPES, makeBus } from "./recipes";
let ctx, bus, audio;
let muted = localStorage.mute === "yes";
let track = Number(localStorage.track || 0),
  volume = Number(localStorage.level || 0.36);
function startMusic() {
  if (muted || track === 2 || document.hidden) return;
  if (!audio) {
    audio = new Audio("/track" + track + ".mp3");
    audio.loop = true;
  }
  audio.volume = volume;
  if (audio.paused) audio.play().catch(() => {});
}
function stopMusic() {
  audio?.pause();
}
document.addEventListener("visibilitychange", () =>
  document.hidden ? stopMusic() : startMusic(),
);
window.addEventListener("pointerdown", startMusic);
function play(name) {
  if (muted) return;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      bus = makeBus(ctx);
    }
    if (ctx.state === "suspended") ctx.resume();
    RECIPES[name](
      ctx,
      bus,
      Math.max(ctx.currentTime + 0.02, 0.12),
      Math.random,
    );
  } catch {}
}
export const SFX = {
  ...Object.fromEntries(Object.keys(RECIPES).map((k) => [k, () => play(k)])),
  startMusic,
  stopMusic,
  isMuted: () => muted,
  setMuted(m) {
    muted = m;
    localStorage.mute = m ? "yes" : "no";
    if (m) stopMusic();
    else startMusic();
  },
  select(i) {
    stopMusic();
    audio = null;
    track = i;
    localStorage.track = i;
    startMusic();
  },
  level(v) {
    volume = v;
    localStorage.level = v;
    if (audio) audio.volume = v;
  },
  settings: () => ({ track, volume, muted }),
};
