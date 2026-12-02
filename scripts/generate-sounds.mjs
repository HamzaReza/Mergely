// Generates every game sound effect as 16-bit PCM mono 44.1 kHz WAV.
// Pure Node, no downloads. Each effect is levelled by loudness (RMS), not by
// peak, with a soft limiter keeping peaks at or below 0.9, and padded to at
// least 60 ms (react-native-audio-api rejects very short WAVs).
//   yarn gen:sounds

import { Buffer } from 'node:buffer';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RATE = 44100;
const PEAK = 0.9;
const MIN_MS = 60;
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'sounds');

/** RMS targets in dBFS. Error/feedback sounds sit a little lower. */
export const TARGETS = {
  drop: -16,
  merge1: -16,
  merge2: -16,
  merge3: -16,
  merge4: -16,
  combo: -16,
  bigMerge: -16,
  warning: -18.5,
  gameover: -16,
  tap: -18.5,
  coin: -16,
  record: -16,
};

const TAU = Math.PI * 2;

function buffer(ms) {
  return new Float64Array(Math.ceil((RATE * ms) / 1000));
}

/** Deterministic noise (no Math.random, so files are reproducible). */
function noise(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x80000000 - 1;
  };
}

/** Adds a tone with an exponential-glide pitch and an attack/decay envelope. */
function tone(buf, { start = 0, ms, f0, f1 = f0, attack = 4, decay, gain = 1, harmonics = [1] }) {
  const n0 = Math.floor((RATE * start) / 1000);
  const n = Math.floor((RATE * ms) / 1000);
  let phase = 0;
  for (let i = 0; i < n && n0 + i < buf.length; i++) {
    const t = i / n;
    const f = f0 * Math.pow(f1 / f0, t);
    phase += (TAU * f) / RATE;
    const tms = (i * 1000) / RATE;
    const env = Math.min(1, tms / attack) * Math.exp(-tms / decay);
    let v = 0;
    harmonics.forEach((h, k) => {
      v += h * Math.sin(phase * (k + 1));
    });
    buf[n0 + i] += v * env * gain;
  }
}

function noiseBurst(buf, { start = 0, ms, decay, gain, seed = 1, lowpass = 0.3 }) {
  const rnd = noise(seed);
  const n0 = Math.floor((RATE * start) / 1000);
  const n = Math.floor((RATE * ms) / 1000);
  let y = 0;
  for (let i = 0; i < n && n0 + i < buf.length; i++) {
    y += lowpass * (rnd() - y);
    buf[n0 + i] += y * Math.exp(-((i * 1000) / RATE) / decay) * gain;
  }
}

function rms(buf) {
  let s = 0;
  for (const v of buf) s += v * v;
  return Math.sqrt(s / buf.length);
}

function peak(buf) {
  let p = 0;
  for (const v of buf) p = Math.max(p, Math.abs(v));
  return p;
}

const KNEE = 0.6;
function limit(v) {
  const a = Math.abs(v);
  if (a <= KNEE) return v;
  return Math.sign(v) * (KNEE + (PEAK - KNEE) * Math.tanh((a - KNEE) / (PEAK - KNEE)));
}

/** Scales to the RMS target; the soft limiter keeps peaks at or below 0.9. */
export function level(buf, targetDb) {
  const target = Math.pow(10, targetDb / 20);
  let gain = target / Math.max(rms(buf), 1e-9);
  let out = buf;
  for (let iter = 0; iter < 12; iter++) {
    out = buf.map((v) => limit(v * gain));
    const r = rms(out);
    if (Math.abs(20 * Math.log10(r / target)) < 0.1) break;
    gain *= target / r;
  }
  return out;
}

function pad(buf) {
  const min = Math.ceil((RATE * MIN_MS) / 1000);
  if (buf.length >= min) return buf;
  const out = new Float64Array(min);
  out.set(buf);
  return out;
}

export function toWav(buf) {
  const data = Buffer.alloc(buf.length * 2);
  for (let i = 0; i < buf.length; i++) {
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, buf[i])) * 32767), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

/** Merge "bloop" for a tier band: bigger fruit, lower and rounder. */
function merge(band) {
  const f = [620, 470, 350, 250][band];
  const b = buffer(240 + band * 40);
  tone(b, { ms: 240 + band * 40, f0: f * 0.78, f1: f * 1.22, attack: 3, decay: 70 + band * 15, harmonics: [1, 0.25, 0.08] });
  tone(b, { start: 18, ms: 200, f0: f * 1.5, f1: f * 1.8, attack: 3, decay: 40, gain: 0.18 });
  return b;
}

export const SOUNDS = {
  drop: () => {
    const b = buffer(150);
    tone(b, { ms: 150, f0: 170, f1: 70, attack: 2, decay: 45, harmonics: [1, 0.35] });
    noiseBurst(b, { ms: 40, decay: 8, gain: 0.35, seed: 3 });
    return b;
  },
  merge1: () => merge(0),
  merge2: () => merge(1),
  merge3: () => merge(2),
  merge4: () => merge(3),
  combo: () => {
    const b = buffer(260);
    tone(b, { ms: 120, f0: 660, attack: 3, decay: 50, harmonics: [1, 0.3] });
    tone(b, { start: 90, ms: 170, f0: 880, attack: 3, decay: 70, harmonics: [1, 0.3] });
    return b;
  },
  bigMerge: () => {
    const b = buffer(700);
    for (const [f, g] of [[523.25, 1], [659.25, 0.8], [783.99, 0.7]]) {
      tone(b, { ms: 700, f0: f, attack: 6, decay: 230, gain: g, harmonics: [1, 0.2, 0.1] });
    }
    tone(b, { start: 60, ms: 400, f0: 2093, f1: 2637, attack: 5, decay: 90, gain: 0.25 });
    return b;
  },
  warning: () => {
    const b = buffer(320);
    tone(b, { ms: 110, f0: 440, attack: 4, decay: 60, harmonics: [1, 0, 0.3] });
    tone(b, { start: 170, ms: 120, f0: 440, attack: 4, decay: 60, harmonics: [1, 0, 0.3] });
    return b;
  },
  gameover: () => {
    const b = buffer(820);
    tone(b, { ms: 260, f0: 523.25, attack: 6, decay: 140, harmonics: [1, 0.25] });
    tone(b, { start: 220, ms: 260, f0: 392, attack: 6, decay: 140, harmonics: [1, 0.25] });
    tone(b, { start: 440, ms: 380, f0: 261.63, f1: 246.94, attack: 6, decay: 220, harmonics: [1, 0.25] });
    return b;
  },
  tap: () => {
    const b = buffer(40);
    tone(b, { ms: 35, f0: 1250, attack: 1, decay: 9, harmonics: [1, 0.2] });
    noiseBurst(b, { ms: 12, decay: 3, gain: 0.25, seed: 7, lowpass: 0.6 });
    return b;
  },
  coin: () => {
    const b = buffer(380);
    tone(b, { ms: 120, f0: 987.77, attack: 2, decay: 60, harmonics: [1, 0.15, 0.1] });
    tone(b, { start: 80, ms: 300, f0: 1318.5, attack: 2, decay: 120, harmonics: [1, 0.15, 0.1] });
    return b;
  },
  record: () => {
    const b = buffer(760);
    [523.25, 659.25, 783.99, 1046.5].forEach((f, k) => {
      tone(b, { start: k * 110, ms: k === 3 ? 420 : 160, f0: f, attack: 4, decay: k === 3 ? 200 : 80, harmonics: [1, 0.3, 0.1] });
    });
    return b;
  },
};

export function renderSound(name) {
  return level(pad(SOUNDS[name]()), TARGETS[name]);
}

function main() {
  mkdirSync(OUT, { recursive: true });
  for (const name of Object.keys(SOUNDS)) {
    const buf = renderSound(name);
    const wav = toWav(buf);
    writeFileSync(join(OUT, `${name}.wav`), wav);
    const db = 20 * Math.log10(rms(buf));
    console.log(
      `${name.padEnd(9)} ${String(Math.round((buf.length * 1000) / RATE)).padStart(4)} ms  ` +
        `${(wav.length / 1024).toFixed(1).padStart(5)} KB  RMS ${db.toFixed(1)} dBFS  peak ${peak(buf).toFixed(3)}`,
    );
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
