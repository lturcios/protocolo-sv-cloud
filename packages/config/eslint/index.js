// Shared ESLint flat config for the Protocolo SV Cloud monorepo.
// Package boundaries (docs/04 §2) are enforced by dependency-cruiser (.dependency-cruiser.cjs);
// this config covers code quality and per-area API restrictions.
import js from '@eslint/js';
import tsPlugin from '@typescript-eslint/eslint-plugin';

const NODE_GLOBALS = {
  console: 'readonly',
  process: 'readonly',
  URL: 'readonly',
  setTimeout: 'readonly',
  clearTimeout: 'readonly',
};

const ignores = {
  ignores: [
    '**/node_modules/**',
    '**/dist/**',
    '**/build/**',
    '**/coverage/**',
    '**/.turbo/**',
    '**/generated/**',
    'playwright-report/**',
    'test-results/**',
    'out/**',
    '.claude/**',
    '.atl/**',
    '.engram/**',
  ],
};

// NestJS modules are decorated classes with only static members (e.g. `register()`).
const nestConventions = {
  files: ['apps/api/**/*.ts', 'apps/worker/**/*.ts'],
  rules: {
    '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
  },
};

const plainJsInNode = {
  files: ['**/*.{js,mjs,cjs}'],
  languageOptions: { globals: NODE_GLOBALS },
};

const commonJsInNode = {
  files: ['**/*.cjs'],
  languageOptions: {
    sourceType: 'commonjs',
    globals: { ...NODE_GLOBALS, module: 'writable', require: 'readonly', __dirname: 'readonly' },
  },
  rules: { '@typescript-eslint/no-require-imports': 'off' },
};

// ADR-0001: the layout engine is pure. No DOM and no Node APIs; fonts arrive as Uint8Array.
const layoutEnginePurity = {
  files: ['packages/layout-engine/**/*.{ts,tsx,js,mjs,cjs}'],
  rules: {
    'no-restricted-globals': [
      'error',
      ...['document', 'window', 'Buffer', 'process'].map((name) => ({
        name,
        message: '@psv/layout-engine must stay free of DOM and Node APIs (ADR-0001).',
      })),
    ],
    'no-restricted-imports': [
      'error',
      {
        paths: ['fs', 'node:fs', 'fs/promises', 'node:fs/promises', 'path', 'node:path'].map(
          (name) => ({
            name,
            message: '@psv/layout-engine must not use Node APIs; receive bytes instead (ADR-0001).',
          }),
        ),
      },
    ],
  },
};

// ADR-0001 verification: never position lines with browser text measurement.
const sheetViewNoBrowserMeasurement = {
  files: ['apps/web/src/features/sheet-view/**/*.{ts,tsx}'],
  rules: {
    'no-restricted-properties': [
      'error',
      ...['measureText', 'getBoundingClientRect'].map((property) => ({
        property,
        message:
          'Sheet view must use LayoutResult coordinates, not browser measurement (ADR-0001).',
      })),
    ],
  },
};

// ADR-0007: visible text lives in i18n, never as JSX literals inside features (tests excepted).
const featuresNoJsxLiterals = {
  files: ['apps/web/src/features/**/*.tsx'],
  ignores: ['**/*.test.tsx', '**/*.spec.tsx'],
  rules: {
    'no-restricted-syntax': [
      'error',
      {
        selector: 'JSXText[value=/\\S/]',
        message: 'Move visible text to i18n (ADR-0007).',
      },
    ],
  },
};

export const psvConfig = [
  ignores,
  js.configs.recommended,
  ...tsPlugin.configs['flat/strict'],
  ...tsPlugin.configs['flat/stylistic'],
  nestConventions,
  plainJsInNode,
  commonJsInNode,
  layoutEnginePurity,
  sheetViewNoBrowserMeasurement,
  featuresNoJsxLiterals,
];

export default psvConfig;
