const state = {
  context: null,
  master: null,
  muted: false,
  ambienceRequested: false,
  ambienceNodes: null,
  noiseBuffer: null,
};

function getContext() {
  if (state.context) return state.context;

  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;

    const context = new AudioContextClass();
    const master = context.createGain();
    master.gain.value = state.muted ? 0 : 0.7;
    master.connect(context.destination);

    state.context = context;
    state.master = master;
    return context;
  } catch {
    return null;
  }
}

function outputGain() {
  const context = getContext();
  if (!context || !state.master || state.muted) return null;

  const gain = context.createGain();
  gain.connect(state.master);
  return gain;
}

function envelope(gain, start, peak, attack, decay, duration, sustain = 0) {
  const now = start;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), now + attack);
  if (sustain > 0) {
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, sustain), now + attack + decay);
    gain.gain.setValueAtTime(Math.max(0.0002, sustain), now + duration * 0.72);
  } else {
    gain.gain.exponentialRampToValueAtTime(0.0002, now + attack + decay);
  }
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
}

function tone({
  frequency = 440,
  endFrequency = frequency,
  type = "sine",
  volume = 0.15,
  attack = 0.02,
  decay = 0.12,
  duration = 0.2,
  at = 0,
  filter = null,
} = {}) {
  const context = getContext();
  const gain = outputGain();
  if (!context || !gain) return;

  try {
    const now = context.currentTime + at;
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(Math.max(20, frequency), now);
    if (endFrequency !== frequency) {
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), now + duration);
    }

    let destination = gain;
    if (filter) {
      const lowpass = context.createBiquadFilter();
      lowpass.type = filter.type || "lowpass";
      lowpass.frequency.setValueAtTime(filter.frequency || 1800, now);
      lowpass.Q.value = filter.q || 0.7;
      oscillator.connect(lowpass);
      lowpass.connect(gain);
      destination = lowpass;
    } else {
      oscillator.connect(gain);
    }

    envelope(gain, now, volume, attack, decay, duration);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.03);
    oscillator.onended = () => {
      try {
        oscillator.disconnect();
        if (destination !== gain) destination.disconnect();
        gain.disconnect();
      } catch {}
    };
  } catch {}
}

function getNoiseBuffer(context) {
  if (state.noiseBuffer && state.noiseBuffer.sampleRate === context.sampleRate) {
    return state.noiseBuffer;
  }

  try {
    const length = Math.max(1, Math.floor(context.sampleRate * 1.5));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length * 0.15);
    }

    state.noiseBuffer = buffer;
    return buffer;
  } catch {
    return null;
  }
}

function noise({
  volume = 0.12,
  duration = 0.25,
  at = 0,
  frequency = 1200,
  endFrequency = frequency,
  type = "lowpass",
  q = 0.7,
} = {}) {
  const context = getContext();
  const gain = outputGain();
  if (!context || !gain) return;

  try {
    const buffer = getNoiseBuffer(context);
    if (!buffer) return;

    const now = context.currentTime + at;
    const source = context.createBufferSource();
    source.buffer = buffer;

    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(Math.max(30, frequency), now);
    if (endFrequency !== frequency) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(30, endFrequency), now + duration);
    }
    filter.Q.value = q;

    source.connect(filter);
    filter.connect(gain);
    envelope(gain, now, volume, 0.015, duration * 0.7, duration);
    source.start(now);
    source.stop(now + duration + 0.03);
    source.onended = () => {
      try {
        source.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch {}
    };
  } catch {}
}

function stopAmbience() {
  if (!state.ambienceNodes) return;
  const { oscillators, gains, filters } = state.ambienceNodes;
  const context = state.context;

  try {
    const now = context ? context.currentTime : 0;
    for (const gain of gains) {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0.0001, now, 0.2);
    }
    for (const oscillator of oscillators) {
      oscillator.stop(now + 0.8);
    }
    setTimeout(() => {
      for (const node of [...oscillators, ...gains, ...filters]) {
        try {
          node.disconnect();
        } catch {}
      }
    }, 1000);
  } catch {}

  state.ambienceNodes = null;
}

function beginAmbience() {
  const context = state.context;
  if (!context || state.muted || state.ambienceNodes || !state.ambienceRequested) return;

  try {
    const oscillators = [];
    const gains = [];
    const filters = [];

    for (const [frequency, volume] of [[110, 0.014], [164.81, 0.008]]) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const filter = context.createBiquadFilter();

      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      filter.type = "lowpass";
      filter.frequency.value = 360;
      gain.gain.value = volume;

      oscillator.connect(filter);
      filter.connect(gain);
      gain.connect(state.master);
      oscillator.start();

      oscillators.push(oscillator);
      gains.push(gain);
      filters.push(filter);
    }

    state.ambienceNodes = { oscillators, gains, filters };
  } catch {}
}

function playCatchJingle(rarity = 1) {
  const tier = Math.max(1, Math.min(5, Math.floor(Number(rarity) || 1)));
  const roots = [523.25, 587.33, 659.25, 783.99, 880];
  const root = roots[tier - 1];
  const notes = tier >= 4
    ? [root, root * 1.25, root * 1.5, root * 2]
    : [root, root * 1.25, root * 1.5];

  notes.forEach((frequency, index) => {
    tone({
      frequency,
      endFrequency: frequency * 1.015,
      type: index === notes.length - 1 ? "sine" : "triangle",
      volume: tier >= 4 ? 0.12 : 0.095,
      attack: 0.025,
      decay: 0.24,
      duration: tier >= 4 ? 0.55 : 0.38,
      at: index * 0.095,
    });
  });

  if (tier >= 4) {
    tone({
      frequency: root * 0.5,
      type: "sine",
      volume: 0.07,
      attack: 0.04,
      decay: 0.35,
      duration: 0.7,
      at: 0.08,
    });
  }
}

export const sfx = {
  unlock() {
    const context = getContext();
    if (!context) return Promise.resolve(false);

    try {
      const result = context.state === "suspended" ? context.resume() : Promise.resolve();
      return Promise.resolve(result)
        .then(() => {
          beginAmbience();
          return true;
        })
        .catch(() => false);
    } catch {
      return Promise.resolve(false);
    }
  },

  cast() {
    tone({ frequency: 210, endFrequency: 115, type: "triangle", volume: 0.13, attack: 0.01, decay: 0.16, duration: 0.22 });
    noise({ volume: 0.055, duration: 0.16, frequency: 1500, endFrequency: 700 });
  },

  splash() {
    noise({ volume: 0.16, duration: 0.34, frequency: 2200, endFrequency: 420, q: 0.55 });
    tone({ frequency: 480, endFrequency: 185, type: "sine", volume: 0.075, attack: 0.005, decay: 0.18, duration: 0.28 });
  },

  bite() {
    tone({ frequency: 740, endFrequency: 980, type: "sine", volume: 0.13, attack: 0.012, decay: 0.1, duration: 0.17 });
    tone({ frequency: 1110, endFrequency: 880, type: "triangle", volume: 0.07, attack: 0.01, decay: 0.1, duration: 0.15, at: 0.09 });
  },

  hook() {
    tone({ frequency: 360, endFrequency: 720, type: "triangle", volume: 0.14, attack: 0.012, decay: 0.16, duration: 0.23 });
    tone({ frequency: 920, endFrequency: 680, type: "sine", volume: 0.055, attack: 0.008, decay: 0.1, duration: 0.14, at: 0.045 });
  },

  reelTick() {
    tone({ frequency: 880, endFrequency: 640, type: "square", volume: 0.035, attack: 0.003, decay: 0.045, duration: 0.06 });
  },

  catchJingle(rarity) {
    playCatchJingle(rarity);
  },

  coin() {
    tone({ frequency: 1320, endFrequency: 1760, type: "sine", volume: 0.095, attack: 0.008, decay: 0.13, duration: 0.19 });
    tone({ frequency: 1980, endFrequency: 1650, type: "sine", volume: 0.045, attack: 0.008, decay: 0.1, duration: 0.14, at: 0.075 });
  },

  ui() {
    tone({ frequency: 560, endFrequency: 680, type: "sine", volume: 0.055, attack: 0.008, decay: 0.08, duration: 0.12 });
  },

  snap() {
    noise({ volume: 0.19, duration: 0.28, frequency: 1800, endFrequency: 180, q: 1.4 });
    tone({ frequency: 260, endFrequency: 55, type: "sawtooth", volume: 0.12, attack: 0.004, decay: 0.17, duration: 0.24 });
  },

  startAmbience() {
    state.ambienceRequested = true;
    beginAmbience();
  },

  setMuted(muted) {
    state.muted = Boolean(muted);

    if (state.master && state.context) {
      try {
        const now = state.context.currentTime;
        state.master.gain.cancelScheduledValues(now);
        state.master.gain.setTargetAtTime(state.muted ? 0 : 0.7, now, 0.035);
      } catch {}
    }

    if (state.muted) {
      stopAmbience();
    } else {
      beginAmbience();
    }
  },
};
