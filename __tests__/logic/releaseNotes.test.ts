/// <reference types="node" />
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const DIR = join(__dirname, '..', '..', 'store-listing', 'release-notes');
const LISTINGS = readdirSync(join(DIR, '..'))
  .filter((f) => f.endsWith('.md') && f !== 'README.md')
  .map((f) => f.replace(/\.md$/, ''))
  .sort();

describe.each(readdirSync(DIR).filter((f) => f.endsWith('.txt')))('release notes %s', (file) => {
  const text = readFileSync(join(DIR, file), 'utf8');
  const blocks = [...text.matchAll(/<([A-Za-z0-9-]+)>\n([\s\S]*?)\n<\/\1>/g)];

  it('has one block per store listing language', () => {
    expect(blocks.map((b) => b[1]).sort()).toEqual(LISTINGS);
  });

  it.each(blocks.map((b) => [b[1], b[2]] as const))('%s is within Play’s 500-character limit', (_tag, body) => {
    expect([...body].length).toBeLessThanOrEqual(500);
    expect(body).toContain('Mergely');
  });
});
