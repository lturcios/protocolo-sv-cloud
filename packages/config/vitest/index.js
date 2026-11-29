// Shared Vitest preset. Every package's vitest.config.ts calls definePsvVitestConfig with its
// line-coverage threshold from NFR-MAINT-01; coverage always runs, so `pnpm -w test` fails
// whenever a package drops below its threshold.
import { defineConfig, mergeConfig } from 'vitest/config';

/**
 * @param {object} options
 * @param {number} options.coverageLines Minimum line coverage in percent (NFR-MAINT-01).
 * @param {import('vitest/config').UserConfig} [options.overrides] Package-specific settings.
 */
export function definePsvVitestConfig({ coverageLines, overrides = {} }) {
  if (typeof coverageLines !== 'number' || coverageLines < 0 || coverageLines > 100) {
    throw new Error('definePsvVitestConfig: coverageLines (0-100) is required (NFR-MAINT-01).');
  }
  const fcSeed = Number(process.env.FC_SEED ?? 42);
  if (!Number.isInteger(fcSeed)) {
    throw new Error('definePsvVitestConfig: FC_SEED must be an integer.');
  }
  const base = defineConfig({
    test: {
      environment: 'node',
      // fast-check seed for tests that cannot read process.env (the pure layout engine, ADR-0001):
      // `inject('fcSeed')` from vitest. FC_SEED overrides it, default 42 (docs/12).
      provide: { fcSeed },
      include: ['src/**/*.test.{ts,tsx}', 'test/**/*.test.{ts,tsx}'],
      coverage: {
        enabled: true,
        provider: 'v8',
        reporter: ['text', 'json-summary'],
        include: ['src/**/*.{ts,tsx}'],
        exclude: ['src/**/*.test.{ts,tsx}', 'src/**/*.d.ts'],
        thresholds: { lines: coverageLines },
      },
    },
  });
  return mergeConfig(base, overrides);
}

export default definePsvVitestConfig;
