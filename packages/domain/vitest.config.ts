import { definePsvVitestConfig } from '@psv/config/vitest';

// NFR-MAINT-01: domain 90 % line coverage.
export default definePsvVitestConfig({ coverageLines: 90 });
