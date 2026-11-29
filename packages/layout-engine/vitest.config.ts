import { definePsvVitestConfig } from '@psv/config/vitest';

// NFR-MAINT-01 and E03-T01 DoD: layout-engine 95 % line coverage.
// Property suites run hundreds of full layouts; under `pnpm -w verify` every package tests in
// parallel, so the 5 s default is too tight. Speed itself is measured in E03-T12.
export default definePsvVitestConfig({
  coverageLines: 95,
  overrides: { test: { testTimeout: 30_000 } },
});
