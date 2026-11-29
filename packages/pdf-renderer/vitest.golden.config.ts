import { defineConfig } from 'vitest/config';

// Golden PDF (E04-T06): `test:golden` compares, `golden:update` rewrites. Kept apart from `test`.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/golden/**/*.golden.ts'],
    testTimeout: 120_000,
    // Lists skipped cases too, so the reason for skipping is always visible.
    reporters: ['verbose'],
  },
});
