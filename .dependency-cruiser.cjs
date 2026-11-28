// Package dependency rules from docs/04 §2, checked by `pnpm -w lint`.

// Tooling config files (vitest.config.ts, etc.) may import @psv/config; package source may not.
const TOOLING_CONFIG = '(^|/)[^/]+\\.config\\.(ts|mts|js|mjs|cjs)$';
/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'packages-not-to-apps',
      severity: 'error',
      comment: 'Packages never import from apps/* (docs/04 §2).',
      from: { path: '^packages/' },
      to: { path: '^apps/' },
    },
    {
      name: 'leaf-packages-no-internal-deps',
      severity: 'error',
      comment: 'domain, num-letras, calc and fonts depend on no internal package (docs/04 §2).',
      from: { path: '^packages/(domain|num-letras|calc|fonts)/', pathNot: TOOLING_CONFIG },
      to: { path: '^packages/', pathNot: '^packages/$1/' },
    },
    {
      name: 'layout-engine-allowed-deps',
      severity: 'error',
      comment: 'layout-engine may only depend on domain and fonts (docs/04 §2).',
      from: { path: '^packages/layout-engine/', pathNot: TOOLING_CONFIG },
      to: { path: '^packages/', pathNot: '^packages/(layout-engine|domain|fonts)/' },
    },
    {
      name: 'layout-engine-no-node-builtins',
      severity: 'error',
      comment: 'layout-engine must not use Node APIs; fonts arrive as Uint8Array (ADR-0001).',
      from: { path: '^packages/layout-engine/' },
      to: { dependencyTypes: ['core'] },
    },
    {
      name: 'pdf-renderer-allowed-deps',
      severity: 'error',
      comment: 'pdf-renderer may only depend on layout-engine, domain and fonts (docs/04 §2).',
      from: { path: '^packages/pdf-renderer/', pathNot: TOOLING_CONFIG },
      to: { path: '^packages/', pathNot: '^packages/(pdf-renderer|layout-engine|domain|fonts)/' },
    },
    {
      name: 'api-contract-allowed-deps',
      severity: 'error',
      comment: 'api-contract may only depend on domain (docs/04 §2).',
      from: { path: '^packages/api-contract/', pathNot: TOOLING_CONFIG },
      to: { path: '^packages/', pathNot: '^packages/(api-contract|domain)/' },
    },
    {
      name: 'no-circular',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'not-to-unresolvable',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '(^|/)(node_modules|dist|build|coverage|generated)/' },
    tsPreCompilationDeps: true,
    // Resolves the web app's `@/*` path alias (the only alias in the repo).
    tsConfig: { fileName: 'apps/web/tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      // `source` points workspace packages at their TypeScript sources, so the rules work in a
      // clean clone before any `build` has produced dist/.
      conditionNames: ['source', 'import', 'require', 'node', 'default', 'types'],
      extensions: ['.ts', '.tsx', '.js', '.mjs', '.cjs', '.json'],
    },
  },
};
