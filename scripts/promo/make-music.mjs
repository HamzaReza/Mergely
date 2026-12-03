/**
 * Synthesises an original, royalty-free, playful music bed for the Mergely promo (warm pad,
 * marimba-like plucks, round bass, soft kick, clap and shaker) as a 48 kHz stereo 16-bit WAV.
 * No samples, no downloads.
 *
 * Usage: node make-music.mjs <out.wav> <durationSeconds>
 */
import { Buffer } from 'node:buffer';
import { writeFileSync } from 'node:fs';

const [, , OUT = 'music.wav', DUR_ARG = '36'] = process.argv;
const SR = 48000;
const DUR = Number(DUR_ARG);
const N = Math.ceil(SR * DUR);
const L = new Float32Array(N);
const R = new Float32Array(N);

const BPM = 108;
const BEAT = 60 / BPM;
const BAR = BEAT * 4;

const midi = (m) => 440 * 2 ** ((m - 69) / 12);
/** F major, bouncy: Fmaj7 – Dm7 – Bbmaj7 – C6sus. */
const CHORDS = [
  { root: 41, tones: [60, 64, 65, 69] },
  { root: 38, tones: [60, 62, 65, 69] },
  { root: 46, tones: [58, 62, 65, 69] },
  { root: 48, tones: [60, 62, 65, 67] },
];
/** A small melodic hook over each chord (scale steps above the chord's top tones). */
const HOOK = [
  [72, null, 74, 72, null, 69, 72, null],
  [74, null, 72, 69, null, 65, 69, null],
  [70, null, 72, 74, null, 72, 70, null],
  [72, null, 74, 76, null, 74, 72, null],
];

let seed = 424242;
const noise = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2147483648 - 1;
};

const add = (start, len, fn, pan = 0, gain = 1) => {
  const s0 = Math.max(0, Math.floor(start * SR));
  const s1 = Math.min(N, Math.floor((start + len) * SR));
  const gl = gain * Math.cos(((pan + 1) * Math.PI) / 4);
  const gr = gain * Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = s0; i < s1; i += 1) {
    const t = (i - s0) / SR;
    const v = fn(t);
    L[i] += v * gl;
    R[i] += v * gr;
  }
};

const TWO_PI = Math.PI * 2;
/** Marimba-like pluck: fundamental plus a fast-decaying 4th harmonic. */
const pluck = (f, decay = 7) => (t) =>
  Math.min(1, t / 0.003) *
  Math.exp(-t * decay) *
  (Math.sin(TWO_PI * f * t) + 0.35 * Math.sin(TWO_PI * f * 4 * t) * Math.exp(-t * 30));

const bars = Math.ceil(DUR / BAR) + 1;
/** First bar is pad + plucks only; drums enter on bar 2; the last ~3.5 s ring out on the tonic. */
const endStart = DUR - 3.6;

for (let b = 0; b < bars; b += 1) {
  const t0 = b * BAR;
  if (t0 > DUR) break;
  const isEnd = t0 >= endStart - 0.01;
  const chord = isEnd ? CHORDS[0] : CHORDS[b % CHORDS.length];
  const padLen = isEnd ? DUR - t0 + 0.1 : BAR + 1.0;

  // Warm pad: detuned sines with slow attack / release.
  for (const [k, note] of chord.tones.entries()) {
    const f = midi(note - 12);
    add(
      t0,
      padLen,
      (t) => {
        const env = Math.min(1, t / 0.7) * Math.min(1, Math.max(0, (padLen - t) / 1.0));
        return (
          env *
          (Math.sin(TWO_PI * f * t) * 0.55 +
            Math.sin(TWO_PI * f * 1.005 * t) * 0.35 +
            Math.sin(TWO_PI * f * 2 * t) * 0.06)
        );
      },
      (k - 1.5) * 0.4,
      0.04,
    );
  }

  // Round bass: root on 1, octave bounce on the "and" of 2, fifth on 3 (from bar 2).
  if (b >= 1) {
    const root = midi(chord.root - 12);
    const pattern = isEnd ? [[0, root, DUR - t0]] : [[0, root, BEAT], [1.5, root * 2, BEAT * 0.5], [2, root * 1.5, BEAT], [3, root, BEAT]];
    for (const [beat, f, len] of pattern) {
      add(
        t0 + beat * BEAT,
        len,
        (t) =>
          Math.min(1, t / 0.008) *
          Math.exp(-t * 3) *
          (Math.sin(TWO_PI * f * t) + 0.2 * Math.sin(TWO_PI * f * 2 * t)),
        0,
        0.15,
      );
    }
  }

  if (!isEnd) {
    // Pluck arpeggio on 8ths, ping-pong panned.
    const arp = [0, 2, 1, 3, 2, 1, 3, 2];
    for (let s = 0; s < 8; s += 1) {
      const f = midi(chord.tones[arp[s]]);
      add(t0 + s * (BEAT / 2), 0.7, pluck(f, 9), s % 2 === 0 ? -0.4 : 0.4, 0.05);
    }
    // The hook, from bar 3, with a soft echo.
    if (b >= 2) {
      for (const [s, note] of HOOK[b % HOOK.length].entries()) {
        if (note === null) continue;
        const st = t0 + s * (BEAT / 2);
        add(st, 0.9, pluck(midi(note), 6), 0.1, 0.075);
        add(st + BEAT * 0.75, 0.9, pluck(midi(note), 6), -0.3, 0.025);
      }
    }
  } else if (t0 < DUR) {
    // Final shimmer: a slow rolled tonic chord.
    for (const [k, note] of [65, 69, 72, 76, 77].entries()) {
      add(t0 + k * 0.1, DUR - t0, pluck(midi(note + 12), 1.3), (k - 2) * 0.3, 0.05);
    }
  }

  // Drums from bar 2 (not on the end): kick on 1 and 3, clap on 2 and 4, shaker on off-beats.
  if (b >= 1 && !isEnd) {
    for (const beat of [0, 2]) {
      add(
        t0 + beat * BEAT,
        0.3,
        (t) => Math.exp(-t * 11) * Math.sin(TWO_PI * (50 + 80 * Math.exp(-t * 35)) * t),
        0,
        0.24,
      );
    }
    for (const beat of [1, 3]) {
      let lp = 0;
      add(
        t0 + beat * BEAT,
        0.16,
        (t) => {
          const n = noise();
          lp = lp * 0.55 + n * 0.45;
          const burst = Math.exp(-t * 28) + 0.6 * Math.exp(-Math.abs(t - 0.012) * 300);
          return burst * lp;
        },
        0,
        0.06,
      );
    }
    for (let s = 1; s < 8; s += 2) {
      let lp = 0;
      add(
        t0 + s * (BEAT / 2),
        0.08,
        (t) => {
          const n = noise();
          const hp = n - lp;
          lp = lp * 0.6 + n * 0.4;
          return Math.exp(-t * 60) * hp;
        },
        0.3,
        0.028,
      );
    }
  }
}

// Gentle soft clip, then normalise to a fixed peak (the final gain is set in build-promo.sh).
let peak = 0;
for (let i = 0; i < N; i += 1) {
  L[i] = Math.tanh(L[i] * 1.2);
  R[i] = Math.tanh(R[i] * 1.2);
  peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
}
const g = 0.7 / (peak || 1);
const buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0);
buf.writeUInt32LE(36 + N * 4, 4);
buf.write('WAVE', 8);
buf.write('fmt ', 12);
buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20);
buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SR, 24);
buf.writeUInt32LE(SR * 4, 28);
buf.writeUInt16LE(4, 32);
buf.writeUInt16LE(16, 34);
buf.write('data', 36);
buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i += 1) {
  buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i] * g)) * 32767), 44 + i * 4);
  buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i] * g)) * 32767), 46 + i * 4);
}
writeFileSync(OUT, buf);
console.log(`wrote ${OUT} (${DUR}s)`);
