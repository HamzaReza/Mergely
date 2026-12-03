/**
 * Rewrites the character counts in every store-listing heading
 * (`## Title (n/30 characters)`, `## Short description (n/80 characters)`,
 * `## Full description (n/4000 characters)`) and the keyword count, from the
 * text under each heading. Counts are Unicode code points, which is what the
 * Play Console counts. Fails if a text is over Play's limit.
 *
 * Usage: `yarn listing:counts`
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'store-listing');
const LIMITS = { Title: 30, 'Short description': 80, 'Full description': 4000 };

let failed = false;
for (const file of readdirSync(DIR).filter((f) => f.endsWith('.md') && f !== 'README.md')) {
  const path = join(DIR, file);
  const parts = readFileSync(path, 'utf8').split(/^(?=## )/m);
  const out = parts.map((part) => {
    const [heading, ...rest] = part.split('\n');
    const body = rest.join('\n');
    const name = Object.keys(LIMITS).find((key) => heading.startsWith(`## ${key} (`));
    if (name) {
      const count = [...body.trim()].length;
      if (count > LIMITS[name]) {
        console.error(`${file}: ${name} is ${count}/${LIMITS[name]}`);
        failed = true;
      }
      return `## ${name} (${count}/${LIMITS[name]} characters)\n${body}`;
    }
    if (heading.startsWith('## Keyword suggestions')) {
      const count = body.split('\n').filter((line) => line.startsWith('- ')).length;
      return `## Keyword suggestions (${count})\n${body}`;
    }
    return part;
  });
  writeFileSync(path, out.join(''));
}
if (failed) process.exit(1);
console.log('store-listing counts updated');
