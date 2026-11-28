import { definePsvVitestConfig } from './vitest/index.js';

// @psv/config is not listed in NFR-MAINT-01; it holds shared validation, so it uses the
// strictest library threshold (95 %).
export default definePsvVitestConfig({ coverageLines: 95 });
