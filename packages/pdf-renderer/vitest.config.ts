import { definePsvVitestConfig } from '@psv/config/vitest';

// NFR-MAINT-01: pdf-renderer 85 % line coverage.
export default definePsvVitestConfig({ coverageLines: 85 });
