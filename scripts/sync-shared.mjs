// Copies shared code into functions/src (Cloud Functions deploy only their own
// folder): shared/sim -> functions/src/sim, shared/products.ts ->
// functions/src/products.ts. Runs before functions build, test and deploy;
// __tests__/logic/syncShared.test.ts fails if the copies drift.

import { copyFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const simSrc = join(root, 'shared', 'sim');
const simDst = join(root, 'functions', 'src', 'sim');

rmSync(simDst, { recursive: true, force: true });
mkdirSync(simDst, { recursive: true });
for (const f of readdirSync(simSrc).filter((f) => f.endsWith('.ts'))) {
  copyFileSync(join(simSrc, f), join(simDst, f));
}
copyFileSync(join(root, 'shared', 'products.ts'), join(root, 'functions', 'src', 'products.ts'));
console.log('synced shared/sim and shared/products.ts into functions/src');
