// Synthesized sound effects for Lantern Cove. No audio assets: every sound
// is oscillators and filtered noise through one master gain. The context is
// created lazily on the first user gesture (unlock) to satisfy autoplay rules.

let ctx = null;
let master = null;
let muted = false;
let ambienceOn = false;

function ensure() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  return true;
}

function tone(freq, dur, { type = 'sine', gain = 0.2, slideTo = null, delay = 0 } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur, { gain = 0.2, freq = 800, q = 0.8, delay = 0, slideTo = null } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(freq, t0);
  if (slideTo) filter.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  filter.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

export const sfx = {
  unlock() {
    if (ensure() && ctx.state === 'suspended') ctx.resume();
  },
  setMuted(m) {
    muted = !!m;
    if (master) master.gain.value = muted ? 0 : 0.5;
  },
  startAmbience() {
    if (!ensure() || ambienceOn) return;
    ambienceOn = true;
    // Gentle looping water: filtered noise with a slow LFO on the gain.
    const len = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const g = ctx.createGain();
    g.gain.value = 0.05;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.13;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.025;
    lfo.connect(lfoGain).connect(g.gain);
    src.connect(filter).connect(g).connect(master);
    src.start();
    lfo.start();
  },
  cast() { noise(0.35, { gain: 0.12, freq: 1400, slideTo: 500, q: 1.4 }); },
  splash() {
    noise(0.3, { gain: 0.22, freq: 900, slideTo: 300, q: 0.7 });
    tone(320, 0.18, { type: 'sine', gain: 0.06, slideTo: 140 });
  },
  bite() {
    tone(880, 0.09, { type: 'triangle', gain: 0.16 });
    tone(1320, 0.12, { type: 'triangle', gain: 0.16, delay: 0.09 });
    noise(0.18, { gain: 0.14, freq: 1100, slideTo: 400 });
  },
  hook() { tone(520, 0.14, { type: 'triangle', gain: 0.18, slideTo: 900 }); },
  reelTick() { tone(1900 + Math.random() * 500, 0.03, { type: 'square', gain: 0.025 }); },
  snap() {
    noise(0.12, { gain: 0.25, freq: 2600, q: 2 });
    tone(700, 0.25, { type: 'sawtooth', gain: 0.08, slideTo: 120 });
  },
  catchJingle(rarity = 1) {
    const base = [523, 659, 784, 1047];
    base.forEach((f, i) => tone(f, 0.32, { type: 'triangle', gain: 0.16, delay: i * 0.11 }));
    if (rarity >= 4) {
      [1319, 1568, 2093].forEach((f, i) =>
        tone(f, 0.5, { type: 'sine', gain: 0.14, delay: 0.45 + i * 0.13 }));
    }
  },
  coin() {
    tone(1568, 0.08, { type: 'square', gain: 0.05 });
    tone(2093, 0.16, { type: 'square', gain: 0.05, delay: 0.07 });
  },
  ui() { tone(660, 0.06, { type: 'triangle', gain: 0.08 }); },
};
