// Completes plural forms in every locale file: for each plural key in en.json
// (key_one / key_other), writes exactly the categories that Intl.PluralRules
// reports for the locale, filling a missing one from that locale's _other.
// Files are rewritten in en.json's key order.
//   yarn i18n:plurals

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'i18n', 'locales');
const PLURAL = /_(zero|one|two|few|many|other)$/;
const CATEGORY_ORDER = ['zero', 'one', 'two', 'few', 'many', 'other'];

function rebuild(en, loc, categories, path, missing) {
  const out = {};
  const seenBases = new Set();
  for (const key of Object.keys(en)) {
    const value = en[key];
    if (value !== null && typeof value === 'object') {
      out[key] = rebuild(value, loc?.[key] ?? {}, categories, `${path}${key}.`, missing);
      continue;
    }
    const m = key.match(PLURAL);
    if (!m) {
      if (loc?.[key] === undefined) missing.push(path + key);
      out[key] = loc?.[key] ?? value;
      continue;
    }
    const base = key.slice(0, -m[0].length);
    if (seenBases.has(base)) continue;
    seenBases.add(base);
    const other = loc?.[`${base}_other`];
    if (other === undefined) missing.push(`${path}${base}_other`);
    for (const cat of CATEGORY_ORDER) {
      if (!categories.includes(cat)) continue;
      out[`${base}_${cat}`] = loc?.[`${base}_${cat}`] ?? other ?? en[`${base}_other`];
    }
  }
  return out;
}

const en = JSON.parse(readFileSync(join(DIR, 'en.json'), 'utf8'));
let problems = 0;
for (const file of readdirSync(DIR).filter((f) => f.endsWith('.json'))) {
  const locale = file.replace('.json', '');
  const data = JSON.parse(readFileSync(join(DIR, file), 'utf8'));
  const categories = new Intl.PluralRules(locale).resolvedOptions().pluralCategories;
  const missing = [];
  const next = rebuild(en, data, categories, '', missing);
  writeFileSync(join(DIR, file), JSON.stringify(next, null, 2) + '\n');
  if (missing.length) {
    problems += missing.length;
    console.log(`${locale}: missing ${missing.join(', ')}`);
  }
}
console.log(problems ? `${problems} missing translations` : 'all locales complete');
process.exitCode = problems ? 1 : 0;
