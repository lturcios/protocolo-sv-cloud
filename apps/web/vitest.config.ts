import { fileURLToPath } from 'node:url';

import { definePsvVitestConfig } from '@psv/config/vitest';

// NFR-MAINT-01: web ≥ 60 % lines. Components are rendered with react-dom/server in Node
// (no DOM environment needed yet). main.tsx only mounts the app in the browser.
export default definePsvVitestConfig({
  coverageLines: 60,
  overrides: {
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    test: { coverage: { exclude: ['src/main.tsx'] } },
  },
});
