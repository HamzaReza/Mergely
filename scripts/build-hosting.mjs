// Builds public/ (Firebase Hosting) from hosting/ templates, filling
// {{SUPPORT_EMAIL}}, {{ADMOB_PUBLISHER_ID}} and {{UPDATED}} from the
// environment (.env is read if present). Fails if a value is missing, so a
// placeholder is never deployed.
//   yarn hosting:build

import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const env = { ...process.env };
const dotenv = join(root, '.env');
if (existsSync(dotenv)) {
  for (const line of readFileSync(dotenv, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && env[m[1]] === undefined) env[m[1]] = m[2];
  }
}

const values = {
  SUPPORT_EMAIL: env.EXPO_PUBLIC_SUPPORT_EMAIL ?? '',
  ADMOB_PUBLISHER_ID: env.ADMOB_PUBLISHER_ID ?? '',
  UPDATED: env.POLICY_UPDATED ?? new Date().toISOString().slice(0, 10),
};
const missing = Object.entries(values)
  .filter(([, v]) => !v || v.includes('example.com'))
  .map(([k]) => k);
if (missing.length && !process.argv.includes('--allow-missing')) {
  console.error(`hosting: set ${missing.join(', ')} (EXPO_PUBLIC_SUPPORT_EMAIL, ADMOB_PUBLISHER_ID) before deploying`);
  process.exit(1);
}
if (values.ADMOB_PUBLISHER_ID && !/^pub-\d{10,}$/.test(values.ADMOB_PUBLISHER_ID) && !process.argv.includes('--allow-missing')) {
  console.error('hosting: ADMOB_PUBLISHER_ID must look like pub-1234567890123456');
  process.exit(1);
}

const src = join(root, 'hosting');
const out = join(root, 'public');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const f of readdirSync(src)) {
  let text = readFileSync(join(src, f), 'utf8');
  for (const [k, v] of Object.entries(values)) text = text.replaceAll(`{{${k}}}`, v || `{{${k}}}`);
  writeFileSync(join(out, f), text);
}
console.log(`hosting: built ${readdirSync(out).length} files into public/`);
