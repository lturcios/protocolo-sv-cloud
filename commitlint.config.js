// Conventional Commits in English, ending with the backlog task ID (docs/17 §Git).
// Example: "feat(layout-engine): greedy line breaker [E03-T04]". Only "chore(release)" is exempt.
const TASK_ID_SUFFIX = /\s\[E\d{2}-T\d{2}\]$/;

/** @type {import('@commitlint/types').UserConfig} */
export default {
  extends: ['@commitlint/config-conventional'],
  plugins: [
    {
      rules: {
        'header-task-id': ({ header, type, scope }) => {
          if (type === 'chore' && scope === 'release') return [true];
          return [
            TASK_ID_SUFFIX.test(header ?? ''),
            'header must end with the task ID, e.g. "feat(api): add health endpoint [E00-T06]"',
          ];
        },
      },
    },
  ],
  rules: {
    'header-task-id': [2, 'always'],
    'type-enum': [
      2,
      'always',
      ['feat', 'fix', 'refactor', 'test', 'docs', 'chore', 'perf', 'build', 'ci'],
    ],
  },
};
