/// <reference types="node" />
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..', '..');
const TARGETS = JSON.parse(
  execFileSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      "import { TARGETS } from './scripts/generate-sounds.mjs'; console.log(JSON.stringify(TARGETS))",
    ],
    { cwd: root },
  ).toString(),
) as Record<string, number>;

function readWav(file: string) {
  const buf = readFileSync(file);
  const rate = buf.readUInt32LE(24);
  const bits = buf.readUInt16LE(34);
  const channels = buf.readUInt16LE(22);
  const n = buf.readUInt32LE(40) / 2;
  const samples = new Float64Array(n);
  for (let i = 0; i < n; i++) samples[i] = buf.readInt16LE(44 + i * 2) / 32767;
  return { rate, bits, channels, samples, bytes: buf.length };
}

describe('sound assets', () => {
  const dir = join(root, 'assets', 'sounds');
  const files = readdirSync(dir).filter((f) => f.endsWith('.wav'));

  it('has a file for every sound and nothing else', () => {
    expect(files.map((f) => f.replace('.wav', '')).sort()).toEqual(Object.keys(TARGETS).sort());
  });

  it.each(Object.keys(TARGETS))(
    '%s: 16-bit mono 44.1 kHz, >= 60 ms, < 80 KB, RMS on target, peak <= 0.9',
    (name) => {
      const w = readWav(join(dir, `${name}.wav`));
      expect([w.bits, w.channels, w.rate]).toEqual([16, 1, 44100]);
      expect((w.samples.length * 1000) / w.rate).toBeGreaterThanOrEqual(60);
      expect(w.bytes).toBeLessThan(80 * 1024);
      let sq = 0;
      let peak = 0;
      for (const v of w.samples) {
        sq += v * v;
        peak = Math.max(peak, Math.abs(v));
      }
      const db = 20 * Math.log10(Math.sqrt(sq / w.samples.length));
      expect(Math.abs(db - TARGETS[name])).toBeLessThanOrEqual(1.5);
      expect(peak).toBeLessThanOrEqual(0.9 + 1e-4);
    },
  );
});
