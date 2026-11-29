import { afterEach, describe, expect, it } from 'vitest';

import { definePsvVitestConfig } from '../vitest/index.js';

// The preset provides the fast-check seed to every package (`inject('fcSeed')`), E03-T01.
describe('definePsvVitestConfig: fcSeed', () => {
  const saved = process.env.FC_SEED;
  afterEach(() => {
    if (saved === undefined) delete process.env.FC_SEED;
    else process.env.FC_SEED = saved;
  });

  const seedOf = () => definePsvVitestConfig({ coverageLines: 90 }).test?.provide?.fcSeed;

  it('is 42 when FC_SEED is not set', () => {
    delete process.env.FC_SEED;
    expect(seedOf()).toBe(42);
  });

  it('takes an integer FC_SEED', () => {
    process.env.FC_SEED = '1337';
    expect(seedOf()).toBe(1337);
  });

  it('rejects an FC_SEED that is not an integer', () => {
    process.env.FC_SEED = 'abc';
    expect(seedOf).toThrow(/FC_SEED must be an integer/);
    process.env.FC_SEED = '1.5';
    expect(seedOf).toThrow(/FC_SEED must be an integer/);
  });
});
