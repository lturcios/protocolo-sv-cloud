#!/usr/bin/env node
// Guard for `pnpm --filter @psv/layout-engine golden:update` (E03-T11, docs/06 §10).
// Golden files only change with explicit approval: the update runs only when CONFIRM_GOLDEN=1,
// and the reason for the change must be recorded in the ODD log of the task.
if (process.env.CONFIRM_GOLDEN !== '1') {
  console.error(
    'golden:update refused: set CONFIRM_GOLDEN=1 to rewrite the golden files ' +
      '(bash: CONFIRM_GOLDEN=1 pnpm --filter @psv/layout-engine golden:update; ' +
      'PowerShell: $env:CONFIRM_GOLDEN=1; pnpm --filter @psv/layout-engine golden:update). ' +
      'Review the diff and record why the output changed in the ODD log (docs/06 §10).',
  );
  process.exit(1);
}
console.log('CONFIRM_GOLDEN=1: rewriting golden files. Review the diff and log why they changed.');
