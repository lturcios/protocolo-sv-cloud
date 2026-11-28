import { definePsvVitestConfig } from '@psv/config/vitest';

// NFR-MAINT-01: api ≥ 80 % lines. Bootstrap and infrastructure adapters that need live
// services are excluded from unit coverage and exercised by `pnpm dev` / e2e checks.
export default definePsvVitestConfig({
  coverageLines: 80,
  overrides: {
    test: {
      include: ['src/**/*.test.ts', 'src/**/*.e2e-spec.ts'],
      coverage: {
        exclude: [
          'src/**/*.test.ts',
          'src/**/*.e2e-spec.ts',
          'src/generated/**',
          'src/main.ts',
          'src/app.module.ts',
          'src/infra/**',
        ],
      },
    },
  },
});
