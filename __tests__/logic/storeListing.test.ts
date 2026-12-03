/// <reference types="node" />
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const DIR = join(__dirname, '..', '..', 'store-listing');

interface Section {
  heading: string;
  body: string;
}

/** `## ` sections of a listing file, in order. */
function sections(text: string): Section[] {
  return text
    .split(/^## /m)
    .slice(1)
    .map((part) => {
      const [heading, ...rest] = part.split('\n');
      return { heading: heading.trim(), body: rest.join('\n').trim() };
    });
}

const files = readdirSync(DIR).filter((f) => f.endsWith('.md') && f !== 'README.md');
/** Unicode code points, which is what the Play Console counts. */
const count = (s: string) => [...s].length;

describe('store listings', () => {
  it('has 14 listings including both Spanish variants, plus the README', () => {
    expect(files).toHaveLength(14);
    expect(files).toEqual(expect.arrayContaining(['es-419.md', 'es-ES.md', 'en-US.md']));
    expect(files).not.toContain('es.md');
    expect(readdirSync(DIR)).toContain('README.md');
  });

  it.each(files)('%s: format, limits, brand and stated counts', (f) => {
    const text = readFileSync(join(DIR, f), 'utf8');
    const tag = f.replace(/\.md$/, '');
    expect(text.startsWith('> **')).toBe(true);
    expect(text).toMatch(
      new RegExp(`^# Mergely: Google Play store listing, .+ \\(${tag}\\)$`, 'm'),
    );

    const s = sections(text);
    expect(s.map((x) => x.heading.replace(/ \(.*\)$/, ''))).toEqual([
      'Title',
      'Short description',
      'Full description',
      'Keyword suggestions',
    ]);
    const [title, short, full, keywords] = s;
    for (const [section, limit] of [
      [title, 30],
      [short, 80],
      [full, 4000],
    ] as const) {
      expect(count(section.body)).toBeLessThanOrEqual(limit);
      expect(section.heading).toMatch(new RegExp(`\\((\\d+)/${limit} characters\\)$`));
      expect(Number(/\((\d+)\//.exec(section.heading)?.[1])).toBe(count(section.body));
    }
    expect(title.body.startsWith('Mergely')).toBe(true);
    expect(count(full.body)).toBeGreaterThan(1000);
    // Plain text only: Play shows Markdown and HTML literally.
    expect(full.body).not.toMatch(/<[a-z]|\*\*|^#/m);

    const items = keywords.body.split('\n').filter((line) => line.startsWith('- '));
    expect(items.length).toBeGreaterThanOrEqual(10);
    expect(keywords.heading).toBe(`Keyword suggestions (${items.length})`);
  });
});
