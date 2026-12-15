import { definePsvVitestConfig } from '@psv/config/vitest';

// @psv/physical-test is not listed in NFR-MAINT-01; it uses the default package threshold (85 %).
export default definePsvVitestConfig({ coverageLines: 85 });
