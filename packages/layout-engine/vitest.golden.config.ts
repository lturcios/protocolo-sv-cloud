import { defineConfig } from 'vitest/config';

// Golden files (E03-T11, docs/06 §10): `test:golden` compares, `golden:update` rewrites with -u.
// Kept apart from `test` so coverage and the unit suites are not mixed with the golden check.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/golden/**/*.golden.ts'],
  },
});
