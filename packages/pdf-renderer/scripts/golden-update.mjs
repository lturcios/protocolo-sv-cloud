#!/usr/bin/env node
// golden:update for @psv/pdf-renderer (E04-T06): runs the golden suite in update mode, which
// rasterizes every case (pdftoppm, or Docker with ubuntu 24.04 poppler) and rewrites the PNGs.
// The npm script runs scripts/confirm-golden.mjs first, so CONFIRM_GOLDEN=1 is required.
import { spawnSync } from 'node:child_process';

const result = spawnSync('pnpm', ['exec', 'vitest', 'run', '--config', 'vitest.golden.config.ts'], {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, PSV_GOLDEN_UPDATE: '1' },
});
process.exit(result.status ?? 1);
