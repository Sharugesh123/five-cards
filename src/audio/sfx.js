/* eslint-disable */



// ── Sound Engine (Web Audio API — no files needed) ────────────────────────────
export const SFX = (() => {
  let ctx = null;
  let musicNodes = [];
  let musicGain = null;
  let musicPlaying = false;
  let muted = false;
  let loopTimer=null;
  let fxVolume=0.7, musicVolume=0.35;

  function getCtx() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function tone(freq, type, vol, dur, delay = 0, fadeOut = true) {
    if (muted || fxVolume===0) return;
    vol *= fxVolume;
    try {
      const c = getCtx();
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.connect(gain); gain.connect(c.destination);
      osc.type = type; osc.frequency.setValueAtTime(freq, c.currentTime + delay);
      gain.gain.setValueAtTime(0, c.currentTime + delay);
      gain.gain.linearRampToValueAtTime(vol, c.currentTime + delay + 0.01);
      if (fadeOut) gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + delay + dur);
      osc.start(c.currentTime + delay);
      osc.stop(c.currentTime + delay + dur + 0.05);
    } catch (_) {}
  }

  function noise(vol, dur, delay = 0) {
    if (muted || fxVolume===0) return;
    vol *= fxVolume;
    try {
      const c = getCtx();
      const buf = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource();
      const gain = c.createGain();
      const filter = c.createBiquadFilter();
      src.buffer = buf; filter.type = "bandpass"; filter.frequency.value = 1200;
      src.connect(filter); filter.connect(gain); gain.connect(c.destination);
      gain.gain.setValueAtTime(vol, c.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + delay + dur);
      src.start(c.currentTime + delay);
    } catch (_) {}
  }

  const sounds = {
    // Card swap — crisp swish
    swap() {
      noise(0.28, 0.13);
      noise(0.13, 0.035, 0.12);
      tone(520, "sine", 0.12, 0.12, 0.04);
      tone(320, "sine", 0.08, 0.1, 0.1);
    },
    // Card select/tap
    tap() {
      noise(0.12, 0.04);
      tone(680, "sine", 0.1, 0.08, 0.01);
    },
    // Your turn — bright ding
    yourTurn() {
      tone(660, "sine", 0.18, 0.15);
      tone(880, "sine", 0.15, 0.18, 0.12);
      tone(1100, "sine", 0.1, 0.22, 0.22);
    },
    // Win round — triumphant chord
    win() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, "sine", 0.15, 0.5, i * 0.06));
      tone(1047, "triangle", 0.2, 0.8, 0.28);
    },
    // Wrong show — fail buzzer
    fail() {
      tone(320, "sawtooth", 0.18, 0.15);
      tone(200, "sawtooth", 0.2, 0.25, 0.12);
      tone(140, "sawtooth", 0.15, 0.3, 0.28);
    },
    // Eliminated
    eliminated() {
      tone(440, "sawtooth", 0.15, 0.2);
      tone(330, "sawtooth", 0.18, 0.25, 0.18);
      tone(220, "sawtooth", 0.2, 0.4, 0.38);
      tone(110, "square", 0.15, 0.5, 0.6);
    },
    // Timer warning (low time)
    timerWarn() {
      tone(880, "square", 0.1, 0.06);
    },
    // Game over / winner fanfare
    gameWin() {
      const melody = [523,659,784,659,784,1047];
      melody.forEach((f, i) => tone(f, "sine", 0.18, 0.22, i * 0.14));
      [523, 659, 784].forEach((f, i) => tone(f, "triangle", 0.14, 0.8, melody.length * 0.14 + i * 0.02));
    },
    // Chat send — soft pop
    chat() {
      tone(800, "sine", 0.08, 0.08);
      tone(1000, "sine", 0.06, 0.06, 0.06);
    },
    // Deal cards
    deal() {
      [0, 0.07, 0.14, 0.21, 0.28].forEach(d => {
        noise(0.1, 0.05, d);
        noise(0.16, 0.025, d+0.045);
      });
    },
  };

  // ── Looping card-game background music ──────────────────────────────────────
  // A simple pentatonic loop using Web Audio oscillators
  const THEME_NOTES = [261, 294, 330, 392, 440, 392, 330, 294, 261, 220, 247, 261];
  const THEME_DUR   = [0.3, 0.2, 0.3, 0.4, 0.3, 0.2, 0.3, 0.2, 0.4, 0.3, 0.2, 0.5];

  function startMusic() {
    if (musicPlaying || muted) return;
    musicPlaying = true;
    try {
      const c = getCtx();
      musicGain = c.createGain();
      musicGain.gain.value = 0.12*musicVolume;
      // Reverb-like convolver for warmth
      const conv = c.createConvolver();
      const rBuf = c.createBuffer(2, c.sampleRate * 1.5, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = rBuf.getChannelData(ch);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
      }
      conv.buffer = rBuf;
      musicGain.connect(conv); conv.connect(c.destination);
      musicGain.connect(c.destination);// dry signal

      function scheduleLoop() {
        if (!musicPlaying) return;
        let t = c.currentTime + 0.05;
        // Melody line
        THEME_NOTES.forEach((freq, i) => {
          const osc = c.createOscillator();
          const g = c.createGain();
          osc.type = "triangle";
          osc.frequency.value = freq;
          osc.connect(g); g.connect(musicGain);
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(0.4, t + 0.02);
          g.gain.exponentialRampToValueAtTime(0.001, t + THEME_DUR[i] * 0.85);
          osc.start(t); osc.stop(t + THEME_DUR[i]);
          musicNodes.push(osc); osc.onended=()=>{musicNodes=musicNodes.filter(n=>n!==osc);};
          t += THEME_DUR[i];
        });
        // Bass pulse every beat
        [0, 0.5, 1.0, 1.5, 2.0, 2.5].forEach(beat => {
          const bass = c.createOscillator();
          const bg = c.createGain();
          bass.type = "sine"; bass.frequency.value = 65;
          bass.connect(bg); bg.connect(musicGain);
          bg.gain.setValueAtTime(0, c.currentTime + 0.05 + beat);
          bg.gain.linearRampToValueAtTime(0.6, c.currentTime + 0.07 + beat);
          bg.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.35 + beat);
          bass.start(c.currentTime + 0.05 + beat);
          bass.stop(c.currentTime + 0.4 + beat);
          musicNodes.push(bass); bass.onended=()=>{musicNodes=musicNodes.filter(n=>n!==bass);};
        });
        const totalDur = THEME_DUR.reduce((a, b) => a + b, 0);
        loopTimer=setTimeout(() => { if (musicPlaying) scheduleLoop(); }, (totalDur - 0.3) * 1000);
      }
      scheduleLoop();
    } catch (_) {}
  }

  function stopMusic() {
    musicPlaying = false;
    clearTimeout(loopTimer);
    try { musicNodes.forEach(n => { try { n.stop(); } catch (_) {} }); } catch (_) {}
    musicNodes = [];
  }

  function setMuted(m) {
    muted = m;
    if (m) stopMusic();
  }

  return { ...sounds, setVolumes:(fx,music)=>{fxVolume=fx;musicVolume=music;if(musicGain)musicGain.gain.value=0.12*music;}, startMusic, stopMusic, setMuted, isMuted: () => muted };
})();
