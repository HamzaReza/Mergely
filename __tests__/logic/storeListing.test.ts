/// <reference types="node" />
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const DIR = join(__dirname, '..', '..', 'store-listing');

function sections(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of text.split(/^# /m).slice(1)) {
    const [head, ...rest] = part.split('\n');
    out[head.trim()] = rest.join('\n').trim();
  }
  return out;
}

const files = readdirSync(DIR).filter((f) => f.endsWith('.md'));

describe('store listings', () => {
  it('has 14 listings including both Spanish variants', () => {
    expect(files).toHaveLength(14);
    expect(files).toEqual(expect.arrayContaining(['es-419.md', 'es-ES.md', 'en-US.md']));
    expect(files).not.toContain('es.md');
  });

  it.each(files)('%s: title <= 30 with the brand, short <= 80, full <= 4000, keywords', (f) => {
    const s = sections(readFileSync(join(DIR, f), 'utf8'));
    expect(Object.keys(s)).toEqual(['Title', 'Short description', 'Full description', 'Keywords']);
    expect([...s.Title].length).toBeLessThanOrEqual(30);
    expect(s.Title.startsWith('Mergely')).toBe(true);
    expect([...s['Short description']].length).toBeLessThanOrEqual(80);
    expect([...s['Full description']].length).toBeLessThanOrEqual(4000);
    expect(s['Full description'].length).toBeGreaterThan(300);
    expect(s.Keywords.split(',').length).toBeGreaterThanOrEqual(5);
  });
});
