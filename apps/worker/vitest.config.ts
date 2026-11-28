import { definePsvVitestConfig } from '@psv/config/vitest';

// apps/worker is not listed in NFR-MAINT-01; it follows the api threshold (80 %).
// Bootstrap wiring needs a live Redis and is checked with `pnpm dev`.
export default definePsvVitestConfig({
  coverageLines: 80,
  overrides: {
    test: { coverage: { exclude: ['src/main.ts', 'src/worker.module.ts'] } },
  },
});
