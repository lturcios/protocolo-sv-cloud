import { defineConfig } from 'vitest/config';

// NFR-PERF-01 benchmark (E03-T12): `pnpm --filter @psv/layout-engine bench`. Not part of
// `test` or `verify`, because timings depend on the machine.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['bench/**/*.bench.ts'],
    reporters: ['verbose'],
  },
});
