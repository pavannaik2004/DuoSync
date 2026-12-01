import { getAudioContext, noiseBuffer, onAudioReady } from './sounds';

/**
 * Background music, generated live with the Web Audio API (D97, D110): no audio files.
 * Each style key has its own scale, chord loop, tempo and timbre; the mood sets which
 * layers play. A look-ahead scheduler queues notes slightly ahead of the audio clock.
 *
 *   lobby  — pad and a sparse melody
 *   play   — pad, bass, arpeggio and a soft hi-hat
 *   tense  — faster, plus a kick drum and busier hats (the last minute)
 *   paused — the pad alone, darker and quieter
 */

const LOOKAHEAD_S = 0.15;
const INTERVAL_MS = 25;
const FADE_S = 1.2;

const AEOLIAN = [0, 2, 3, 5, 7, 8, 10];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];

/**
 * root: Hz of the tonic. scale: semitones. prog: chord roots as scale-degree indexes,
 * one per bar. steps: eighth notes per bar (6 = a 6/8 lilt). arp: 'up' | 'updown' |
 * 'random' | 'jig'. lead: octave shift for the melody. density: share of steps that sound.
 */
const PRESETS = {
  default: { root: 146.83, scale: AEOLIAN, prog: [0, 5, 2, 6], bpm: 92, steps: 8, pad: 'sawtooth', padCut: 900, leadWave: 'triangle', leadCut: 2400, lead: 1, arp: 'up', density: 0.8, bass: 'sine' },
  cyber: { root: 110, scale: AEOLIAN, prog: [0, 0, 5, 6], bpm: 112, steps: 8, pad: 'square', padCut: 650, leadWave: 'square', leadCut: 1900, lead: 2, arp: 'updown', density: 1, bass: 'sawtooth', bassCut: 380 },
  noir: { root: 130.81, scale: DORIAN, prog: [0, 3, 1, 4], bpm: 70, steps: 8, pad: 'triangle', padCut: 1300, leadWave: 'sine', leadCut: 3000, lead: 1, arp: 'random', density: 0.45, bass: 'triangle', walk: true, sevenths: true },
  orbital: { root: 164.81, scale: [0, 2, 4, 6, 7, 9, 11], prog: [0, 1, 0, 4], bpm: 80, steps: 8, pad: 'sine', padCut: 2200, leadWave: 'sine', leadCut: 4000, lead: 1, arp: 'up', density: 0.6, bass: 'sine', echo: 0.5 },
  pirate: { root: 146.83, scale: DORIAN, prog: [0, 6, 0, 4], bpm: 132, steps: 6, pad: 'triangle', padCut: 1600, leadWave: 'triangle', leadCut: 3000, lead: 1, arp: 'jig', density: 0.9, bass: 'triangle' },
  haunted: { root: 123.47, scale: [0, 1, 3, 5, 6, 8, 10], prog: [0, 1, 0, 4], bpm: 56, steps: 8, pad: 'sine', padCut: 1200, leadWave: 'sine', leadCut: 5000, lead: 2, arp: 'random', density: 0.3, bass: 'sine', wobble: 22, echo: 0.55 },
  tomb: { root: 82.41, scale: [0, 1, 4, 5, 7, 8, 10], prog: [0, 1, 0, 6], bpm: 84, steps: 8, pad: 'sawtooth', padCut: 550, leadWave: 'sawtooth', leadCut: 1500, lead: 2, arp: 'random', density: 0.55, bass: 'triangle', drone: true },
  arcane: { root: 110, scale: [0, 2, 3, 5, 7, 8, 11], prog: [0, 5, 3, 4], bpm: 88, steps: 8, pad: 'triangle', padCut: 1400, leadWave: 'sine', leadCut: 5000, lead: 2, arp: 'updown', density: 0.7, bass: 'sine', echo: 0.45 },
  polar: { root: 174.61, scale: [0, 2, 4, 7, 9], prog: [0, 3, 1, 2], bpm: 64, steps: 8, pad: 'sine', padCut: 1800, leadWave: 'triangle', leadCut: 3500, lead: 1, arp: 'random', density: 0.35, bass: 'sine', wind: true, echo: 0.4 },
};

const MOODS = {
  lobby: { volume: 0.8, tempo: 1, bass: false, arp: false, melody: 0.22, hats: 0, kick: false, cut: 1 },
  play: { volume: 1, tempo: 1, bass: true, arp: true, melody: 0, hats: 1, kick: false, cut: 1 },
  tense: { volume: 1.1, tempo: 1.22, bass: true, arp: true, melody: 0, hats: 2, kick: true, cut: 1.6 },
  paused: { volume: 0.5, tempo: 1, bass: false, arp: false, melody: 0, hats: 0, kick: false, cut: 0.6 },
};

const MASTER = 0.55;

let enabled = true;
let wanted = null; // { style, mood } the page asked for
let engine = null; // the running engine, or null

function freqOf(preset, degree, octave = 0) {
  const len = preset.scale.length;
  const oct = Math.floor(degree / len);
  const semi = preset.scale[((degree % len) + len) % len] + 12 * (oct + octave);
  return preset.root * 2 ** (semi / 12);
}

function chordDegrees(preset, rootDegree) {
  const tones = [rootDegree, rootDegree + 2, rootDegree + 4];
  if (preset.sevenths) tones.push(rootDegree + 6);
  return tones;
}

function createEngine(ctx) {
  const bus = ctx.createGain();
  bus.gain.value = 0.0001;
  bus.connect(ctx.destination);

  // A feedback echo the melodic voices are sent into.
  const delay = ctx.createDelay(2);
  const feedback = ctx.createGain();
  const wet = ctx.createGain();
  feedback.gain.value = 0.35;
  wet.gain.value = 0.3;
  delay.connect(feedback).connect(delay);
  delay.connect(wet).connect(bus);

  return { ctx, bus, delay, wet, timer: null, nextTime: 0, step: 0, style: null, mood: null };
}

/** One voice: oscillator(s) through a low-pass filter and an envelope, into the bus (and the echo). */
function voice(e, { freq, t, dur, type = 'sine', gain = 0.05, attack = 0.01, release = 0.08, cut = 4000, detune = 0, send = 0 }) {
  const { ctx } = e;
  const amp = ctx.createGain();
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = cut;
  lp.connect(amp);
  amp.connect(e.bus);
  if (send) {
    const s = ctx.createGain();
    s.gain.value = send;
    amp.connect(s).connect(e.delay);
  }
  const end = t + dur;
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(gain, t + attack);
  amp.gain.setValueAtTime(gain, Math.max(t + attack, end - release));
  amp.gain.exponentialRampToValueAtTime(0.0001, end);
  const detunes = detune ? [-detune, detune] : [0];
  detunes.forEach((cents) => {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    osc.detune.value = cents;
    osc.connect(lp);
    osc.start(t);
    osc.stop(end + 0.05);
  });
}

function noiseHit(e, { t, dur, gain, type = 'highpass', freq = 7000, attack = 0.002 }) {
  const { ctx } = e;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer();
  src.loop = dur > 0.9;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(gain, t + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(amp).connect(e.bus);
  src.start(t);
  src.stop(t + dur + 0.05);
}

function kick(e, t) {
  const { ctx } = e;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.frequency.setValueAtTime(130, t);
  osc.frequency.exponentialRampToValueAtTime(42, t + 0.18);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(0.22, t + 0.005);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
  osc.connect(amp).connect(e.bus);
  osc.start(t);
  osc.stop(t + 0.3);
}

function arpIndex(kind, step, steps, size) {
  if (kind === 'updown') {
    const cycle = size * 2 - 2;
    const i = step % cycle;
    return i < size ? i : cycle - i;
  }
  if (kind === 'jig') return [0, 2, 1, 2, 0, 1][step % 6] % size;
  if (kind === 'random') return Math.floor(Math.random() * size);
  return step % size;
}

/** Queues every layer for one eighth-note step at audio time `t`. */
function scheduleStep(e, step, t, stepDur) {
  const p = PRESETS[e.style];
  const m = MOODS[e.mood];
  const posInBar = step % p.steps;
  const bar = Math.floor(step / p.steps);
  const rootDegree = p.prog[bar % p.prog.length];
  const chord = chordDegrees(p, rootDegree);
  const barDur = stepDur * p.steps;
  const cut = (c) => c * m.cut;

  if (posInBar === 0) {
    // Pad: the chord, held for the bar with a slow swell.
    chord.forEach((d) => voice(e, {
      freq: freqOf(p, d), t, dur: barDur + 0.4, type: p.pad, gain: 0.022, attack: 0.5, release: 0.6,
      cut: cut(p.padCut), detune: p.wobble || 7,
    }));
    if (p.drone) voice(e, { freq: p.root / 2, t, dur: barDur + 0.3, type: 'sawtooth', gain: 0.025, attack: 0.3, release: 0.4, cut: 300 });
    if (p.wind) noiseHit(e, { t, dur: barDur, gain: 0.012, type: 'bandpass', freq: 500 + Math.random() * 500, attack: barDur * 0.45 });
  }

  // Bass: on the downbeats (every beat when walking or tense).
  const beat = p.steps === 6 ? posInBar % 3 === 0 : posInBar % 2 === 0;
  if (m.bass && beat && (p.walk || m.kick || posInBar === 0 || posInBar === p.steps / 2)) {
    const degree = p.walk ? chord[(posInBar / 2) % chord.length] : rootDegree;
    voice(e, { freq: freqOf(p, degree, -1), t, dur: stepDur * 1.6, type: p.bass, gain: 0.09, release: 0.12, cut: p.bassCut || 600 });
  }

  // Arpeggio over the chord, an octave or two up, thinned by the preset's density.
  if (m.arp && Math.random() < p.density) {
    const i = arpIndex(p.arp, step, p.steps, chord.length);
    const lift = bar % 8 >= 4 && p.arp !== 'random' ? 1 : 0; // every other 4 bars, an octave higher
    voice(e, {
      freq: freqOf(p, chord[i], p.lead + lift), t, dur: stepDur * 0.9, type: p.leadWave, gain: 0.028, release: stepDur * 0.6,
      cut: cut(p.leadCut), send: p.echo ?? 0.25,
    });
  }

  // Lobby melody: a few scale notes, long and echoing.
  if (m.melody && Math.random() < m.melody) {
    const degree = rootDegree + [0, 2, 4, 5, 7][Math.floor(Math.random() * 5)];
    voice(e, {
      freq: freqOf(p, degree, p.lead), t, dur: stepDur * 3, type: p.leadWave, gain: 0.024, attack: 0.04, release: stepDur * 2,
      cut: cut(p.leadCut), send: (p.echo ?? 0.3) + 0.1,
    });
  }

  if (m.hats) {
    const offbeat = p.steps === 6 ? posInBar % 3 === 2 : posInBar % 2 === 1;
    if (offbeat || m.hats > 1) noiseHit(e, { t, dur: 0.04, gain: offbeat ? 0.02 : 0.01 });
    if (m.hats > 1) noiseHit(e, { t: t + stepDur / 2, dur: 0.03, gain: 0.008 });
  }
  if (m.kick && beat) kick(e, t);
}

function pump() {
  const e = engine;
  if (!e || !e.style) return;
  const p = PRESETS[e.style];
  const stepDur = 60 / (p.bpm * MOODS[e.mood].tempo) / 2;
  while (e.nextTime < e.ctx.currentTime + LOOKAHEAD_S) {
    scheduleStep(e, e.step, e.nextTime, stepDur);
    e.nextTime += stepDur;
    e.step += 1;
  }
}

function fadeTo(e, value, seconds = FADE_S) {
  const now = e.ctx.currentTime;
  e.bus.gain.cancelScheduledValues(now);
  e.bus.gain.setValueAtTime(Math.max(0.0001, e.bus.gain.value), now);
  e.bus.gain.exponentialRampToValueAtTime(Math.max(0.0001, value), now + seconds);
}

function stop() {
  if (!engine) return;
  const e = engine;
  e.style = null;
  fadeTo(e, 0.0001, 0.8);
  clearInterval(e.timer);
  e.timer = null;
}

/** Brings the engine in line with what the page wants, the switch and the tab's visibility. */
function sync() {
  const ctx = getAudioContext();
  const target = enabled && !document.hidden ? wanted : null;
  if (!target) {
    stop();
    return;
  }
  if (!ctx || ctx.state !== 'running') return; // starts on the first gesture (onAudioReady)
  if (!engine) engine = createEngine(ctx);
  const e = engine;
  const style = Object.hasOwn(PRESETS, target.style) ? target.style : 'default';
  const mood = Object.hasOwn(MOODS, target.mood) ? target.mood : 'play';

  if (e.style !== style) {
    e.style = style;
    e.step = 0;
    e.nextTime = ctx.currentTime + 0.08;
    e.wet.gain.value = PRESETS[style].echo ?? 0.3;
    e.delay.delayTime.value = Math.min(1.5, (60 / PRESETS[style].bpm) * 0.75);
  }
  e.mood = mood;
  fadeTo(e, MASTER * MOODS[mood].volume, e.timer ? 0.6 : 2);
  if (!e.timer) {
    e.nextTime = Math.max(e.nextTime, ctx.currentTime + 0.05);
    e.timer = setInterval(pump, INTERVAL_MS);
    pump();
  }
}

onAudioReady(sync);
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', sync);
if (import.meta.env.DEV) {
  window.__duosyncMusic = () => ({ playing: Boolean(engine?.timer), style: engine?.style ?? null, mood: engine?.mood ?? null, steps: engine?.step ?? 0 });
}

/** What the page wants playing: `{ style, mood }`, or null for silence. */
export function setMusicScene(scene) {
  wanted = scene;
  sync();
}

/** The player's switch (and the sound mute): false fades the music out. */
export function setMusicEnabled(on) {
  enabled = on;
  sync();
}

export const MUSIC_STYLES = Object.keys(PRESETS);
export const MUSIC_MOODS = Object.keys(MOODS);
