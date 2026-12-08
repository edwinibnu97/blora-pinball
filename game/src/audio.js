// Synthesized sound only: no audio files. Everything is a small WebAudio patch
// (oscillator + gain envelope, sometimes a noise burst). The context is created
// lazily on the first user gesture, so a silent page never throws.

const PENTA = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5]; // C major pentatonic

export function createAudio() {
  let ctx = null;
  let master = null;
  let ambientTimer = 0;
  let ambientIndex = 0;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
    }
    return ctx;
  }

  /** Call from any user gesture (key / pointer) so sound is allowed. */
  function unlock() {
    const c = ensure();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
  }

  function tone(freq, dur, type, vol, slideTo) {
    const c = ensure();
    if (!c || !master) return;
    try {
      const t0 = c.currentTime;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // Sound is garnish: never break the game.
    }
  }

  function noise(dur, vol, low) {
    const c = ensure();
    if (!c || !master) return;
    try {
      const t0 = c.currentTime;
      const len = Math.max(1, Math.floor(c.sampleRate * dur));
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource();
      src.buffer = buf;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = low || 2400;
      const g = c.createGain();
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(master);
      src.start(t0);
    } catch {
      // Sound is garnish.
    }
  }

  return {
    unlock,
    flipper() {
      tone(240, 0.06, 'square', 0.12, 170);
      noise(0.03, 0.05, 3000);
    },
    bumper() {
      tone(170, 0.12, 'sine', 0.3, 90);
      noise(0.05, 0.12, 1800);
    },
    target() {
      tone(880, 0.07, 'square', 0.12);
    },
    lane() {
      tone(1320, 0.09, 'sine', 0.14);
    },
    lanesComplete() {
      [1046.5, 1318.5, 1568].forEach((f, i) => {
        setTimeout(() => tone(f, 0.14, 'sine', 0.16), i * 70);
      });
    },
    ramp() {
      tone(320, 0.4, 'sine', 0.16, 940);
    },
    sling() {
      tone(520, 0.05, 'square', 0.1, 380);
    },
    launch() {
      tone(130, 0.3, 'sine', 0.2, 620);
    },
    drain() {
      tone(220, 0.5, 'sawtooth', 0.14, 55);
    },
    gameOver() {
      [523.25, 392, 329.63, 261.63].forEach((f, i) => {
        setTimeout(() => tone(f, 0.22, 'triangle', 0.16), i * 130);
      });
    },
    /** Soft pentatonic pluck every few seconds while playing; keeps the table alive. */
    ambient(dt, playing) {
      if (!playing) return;
      ambientTimer += dt;
      if (ambientTimer < 2.4) return;
      ambientTimer = 0;
      ambientIndex = (ambientIndex + 2) % PENTA.length;
      tone(PENTA[ambientIndex], 0.5, 'triangle', 0.035);
    },
  };
}
