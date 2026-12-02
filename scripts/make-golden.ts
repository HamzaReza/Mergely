/// <reference types="node" />
// Regenerates __tests__/sim/golden.json. Run only after an intentional change
// to the simulation, and log the change in docs/DECISIONS.md: every replay and
// leaderboard score recorded before it becomes invalid.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { hashHex, hashWorld } from '../shared/sim';
import { hashTrace, playRandom } from '../__tests__/sim/helpers';

const seed = 20261202;
const drops = 150;
const every = 500;
const { world } = playRandom(seed, drops);
const golden = {
  seed,
  drops,
  every,
  hashes: hashTrace(seed, drops, every).map(hashHex),
  final: {
    score: world.score,
    maxTier: world.maxTierCreated,
    steps: world.step,
    hash: hashHex(hashWorld(world)),
  },
};
writeFileSync(
  join(__dirname, '../__tests__/sim/golden.json'),
  JSON.stringify(golden, null, 2) + '\n',
);
console.log(golden.final, `${golden.hashes.length} checkpoint hashes`);
