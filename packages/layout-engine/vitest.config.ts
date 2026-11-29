import { definePsvVitestConfig } from '@psv/config/vitest';

// NFR-MAINT-01 and E03-T01 DoD: layout-engine 95 % line coverage.
export default definePsvVitestConfig({ coverageLines: 95 });
