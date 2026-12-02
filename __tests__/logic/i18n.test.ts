/// <reference types="node" />
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const DIR = join(__dirname, '..', '..', 'src', 'i18n', 'locales');
const PLURAL = /_(zero|one|two|few|many|other)$/;
type Tree = { [k: string]: string | Tree };

function flatten(t: Tree, prefix = '', out: Record<string, string> = {}) {
  for (const [k, v] of Object.entries(t)) {
    if (typeof v === 'string') out[prefix + k] = v;
    else flatten(v, `${prefix}${k}.`, out);
  }
  return out;
}

const placeholders = (s: string) => [...s.matchAll(/{{\s*(\w+)\s*}}/g)].map((m) => m[1]).sort();
const en = flatten(JSON.parse(readFileSync(join(DIR, 'en.json'), 'utf8')));
const locales = readdirSync(DIR)
  .filter((f) => f.endsWith('.json'))
  .map((f) => f.replace('.json', ''));

describe('locale parity', () => {
  it('ships all 13 languages', () => {
    expect(locales.sort()).toEqual([
      'ar',
      'de',
      'en',
      'es',
      'fr',
      'hi',
      'id',
      'it',
      'ja',
      'ko',
      'pt-BR',
      'ru',
      'tr',
    ]);
  });

  it.each(locales)('%s: same keys as en, plural forms complete for the language', (locale) => {
    const data = flatten(JSON.parse(readFileSync(join(DIR, `${locale}.json`), 'utf8')));
    const categories = new Intl.PluralRules(locale).resolvedOptions().pluralCategories;
    const expected = new Set<string>();
    for (const key of Object.keys(en)) {
      const m = key.match(PLURAL);
      if (!m) expected.add(key);
      else for (const c of categories) expected.add(`${key.slice(0, -m[0].length)}_${c}`);
    }
    expect(Object.keys(data).sort()).toEqual([...expected].sort());
  });

  it.each(locales)('%s: no empty values; placeholders preserved', (locale) => {
    const data = flatten(JSON.parse(readFileSync(join(DIR, `${locale}.json`), 'utf8')));
    for (const [key, value] of Object.entries(data)) {
      expect(value.trim().length).toBeGreaterThan(0);
      const m = key.match(PLURAL);
      const enKey = m ? `${key.slice(0, -m[0].length)}_other` : key;
      const want = placeholders(en[enKey]);
      const got = placeholders(value);
      // A plural form may spell out its number ("one coin"), dropping {{count}}.
      const allowed = m ? want.filter((p) => p !== 'count') : want;
      for (const p of allowed)
        expect({ key, locale, has: got.includes(p) }).toEqual({ key, locale, has: true });
      for (const p of got)
        expect({ key, locale, known: want.includes(p) }).toEqual({ key, locale, known: true });
    }
  });
});
