import { definePsvVitestConfig } from '@psv/config/vitest';

// NFR-MAINT-01 does not list fonts; same bar as the engine that measures them (95 %).
export default definePsvVitestConfig({ coverageLines: 95 });
