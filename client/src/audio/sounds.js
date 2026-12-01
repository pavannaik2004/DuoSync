/**
 * AUDIO-1 sound effects, synthesized with the Web Audio API (no audio files, D97). One
 * AudioContext, created on the first pointer or key press (AUDIO-2: browsers block sound
 * before a gesture). Every cue is short (≤ 1.5 s) and quiet (gain ≤ 0.2). The music
 * engine (music.js) shares this context.
 */
let ctx = null;
let noise = null;
const readyListeners = new Set();

/** The shared AudioContext, or null before the first gesture. */
export function getAudioContext() {
  return ctx;
}

/** Calls `fn` whenever the context starts running (after unlock or a resume). Returns an unsubscribe. */
export function onAudioReady(fn) {
  readyListeners.add(fn);
  return () => readyListeners.delete(fn);
}

/** Creates or resumes the AudioContext. Call from a user gesture. */
export function unlockAudio() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  if (!ctx) {
    ctx = new AudioCtx();
    ctx.addEventListener('statechange', () => {
      if (ctx.state === 'running') readyListeners.forEach((fn) => fn());
    });
    if (import.meta.env.DEV) window.__duosyncAudio = ctx;
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  else if (ctx.state === 'running') readyListeners.forEach((fn) => fn());
}

/** One second of white noise, made once and reused by every noise voice. */
export function noiseBuffer() {
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  }
  return noise;
}

/** One note: `type` wave at `freq` Hz (or a glide to `to`), starting `at` s from now, lasting `dur` s. */
function note({ freq, to = freq, at = 0, dur = 0.15, type = 'sine', gain = 0.15, filter = null }) {
  const t0 = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (to !== freq) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  let out = osc;
  if (filter) {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = filter;
    osc.connect(lp);
    out = lp;
  }
  out.connect(amp).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

/** A burst of filtered noise whose band sweeps from `from` to `to` Hz: whooshes and swishes. */
function sweep({ from, to, at = 0, dur = 0.4, gain = 0.08, q = 1.2 }) {
  const t0 = ctx.currentTime + at;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer();
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.Q.value = q;
  band.frequency.setValueAtTime(from, t0);
  band.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + dur * 0.35);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(band).connect(amp).connect(ctx.destination);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

// Star chimes climb a major triad; each has a bright partial an octave and a fifth up.
const STAR_NOTES = [784, 988, 1175];

const CUES = {
  correct: () => { note({ freq: 523, dur: 0.14 }); note({ freq: 784, at: 0.12, dur: 0.25 }); note({ freq: 1568, at: 0.2, dur: 0.3, gain: 0.04 }); },
  wrong: () => note({ freq: 220, to: 140, dur: 0.35, type: 'sawtooth', gain: 0.12, filter: 900 }),
  unlock: () => {
    sweep({ from: 300, to: 2400, dur: 0.45, gain: 0.05 });
    [392, 523, 659].forEach((freq, i) => note({ freq, at: 0.1 + i * 0.07, dur: 0.16, type: 'triangle', gain: 0.12 }));
  },
  hint: () => { note({ freq: 880, dur: 0.4, gain: 0.1 }); note({ freq: 1320, at: 0.18, dur: 0.5, gain: 0.07 }); },
  warning: () => { note({ freq: 1000, dur: 0.1, type: 'square', gain: 0.06, filter: 2500 }); note({ freq: 1000, at: 0.18, dur: 0.1, type: 'square', gain: 0.06, filter: 2500 }); },
  finish: () => [523, 659, 784, 1047].forEach((freq, i) => note({ freq, at: i * 0.12, dur: i === 3 ? 0.6 : 0.18, type: 'triangle', gain: 0.14 })),
  timeout: () => [392, 330, 262].forEach((freq, i) => note({ freq, at: i * 0.28, dur: 0.4, type: 'sawtooth', gain: 0.08, filter: 1200 })),

  // Interface: a soft click on buttons and tabs.
  tap: () => note({ freq: 1500, to: 1100, dur: 0.05, gain: 0.035 }),
  // Lobby: the 5-second countdown beeps, then a rising "go".
  countdown: () => note({ freq: 660, dur: 0.12, type: 'square', gain: 0.06, filter: 1800 }),
  go: () => {
    note({ freq: 660, to: 1320, dur: 0.22, type: 'square', gain: 0.07, filter: 2600 });
    [1047, 1319, 1568].forEach((freq) => note({ freq, at: 0.2, dur: 0.5, type: 'triangle', gain: 0.06 }));
    sweep({ from: 500, to: 4000, dur: 0.5, gain: 0.05 });
  },
  join: () => { note({ freq: 523, dur: 0.12, type: 'triangle', gain: 0.1 }); note({ freq: 784, at: 0.1, dur: 0.2, type: 'triangle', gain: 0.1 }); },
  ready: () => { note({ freq: 659, dur: 0.08, gain: 0.08 }); note({ freq: 988, at: 0.07, dur: 0.18, gain: 0.08 }); },
  message: () => { note({ freq: 1047, dur: 0.07, gain: 0.05 }); note({ freq: 1319, at: 0.06, dur: 0.12, gain: 0.05 }); },
  // The last ten seconds: alternating tick and tock (`n` is the seconds left).
  clock: (n = 0) => note({ freq: n % 2 ? 1250 : 950, dur: 0.035, type: 'square', gain: 0.05, filter: 3000 }),

  // Results: the tally ticks climb with `progress` (0..1), then the total lands.
  tick: (progress = 0) => note({ freq: 700 + progress * 900, dur: 0.035, type: 'square', gain: 0.035, filter: 2600 }),
  lock: () => {
    note({ freq: 160, to: 55, dur: 0.3, gain: 0.2 });
    note({ freq: 1568, at: 0.02, dur: 0.35, type: 'triangle', gain: 0.05 });
    sweep({ from: 3000, to: 600, dur: 0.25, gain: 0.04 });
  },
  star: (i = 0) => {
    const freq = STAR_NOTES[Math.min(i, 2)];
    note({ freq, dur: 0.6, type: 'triangle', gain: 0.12 });
    note({ freq: freq * 2, at: 0.02, dur: 0.45, gain: 0.04 });
    note({ freq: freq * 3, to: freq * 4, at: 0.05, dur: 0.25, gain: 0.02 });
  },
  starEmpty: () => note({ freq: 247, dur: 0.16, type: 'triangle', gain: 0.06 }),
  fanfare: () => {
    [523, 659, 784].forEach((freq, i) => note({ freq, at: i * 0.1, dur: 0.16, type: 'sawtooth', gain: 0.05, filter: 2200 }));
    [523, 659, 784, 1047].forEach((freq) => note({ freq, at: 0.34, dur: 1.1, type: 'sawtooth', gain: 0.04, filter: 2400 }));
    [1047, 1319, 1568, 2093].forEach((freq, i) => note({ freq, at: 0.4 + i * 0.06, dur: 0.5, type: 'triangle', gain: 0.04 }));
  },
};

export const CUE_NAMES = Object.keys(CUES);

/** Plays a cue (with an optional argument); does nothing before unlockAudio() or where Web Audio is missing. */
export function playCue(name, arg) {
  if (import.meta.env.DEV) (window.__duosyncCues = window.__duosyncCues || []).push(name);
  if (!ctx || ctx.state !== 'running' || !CUES[name]) return;
  CUES[name](arg);
}
