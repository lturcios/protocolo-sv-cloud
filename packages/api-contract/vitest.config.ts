import { definePsvVitestConfig } from '@psv/config/vitest';

// @psv/api-contract is not listed in NFR-MAINT-01; it holds shared validation, so it uses the
// strictest library threshold (95 %), like @psv/config.
export default definePsvVitestConfig({ coverageLines: 95 });
