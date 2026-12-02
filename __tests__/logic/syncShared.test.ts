/// <reference types="node" />
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = join(__dirname, '..', '..');

describe('shared code copied into functions/', () => {
  it('functions/src/sim and products.ts are identical to shared/', () => {
    execFileSync(process.execPath, [join(root, 'scripts', 'sync-shared.mjs')], { cwd: root });
    const simSrc = join(root, 'shared', 'sim');
    const simDst = join(root, 'functions', 'src', 'sim');
    const files = readdirSync(simSrc).filter((f) => f.endsWith('.ts'));
    expect(readdirSync(simDst).sort()).toEqual(files.sort());
    for (const f of files)
      expect(readFileSync(join(simDst, f), 'utf8')).toBe(readFileSync(join(simSrc, f), 'utf8'));
    expect(readFileSync(join(root, 'functions', 'src', 'products.ts'), 'utf8')).toBe(
      readFileSync(join(root, 'shared', 'products.ts'), 'utf8'),
    );
  });
});
