import type { UserConfig } from 'vitest/config';

export interface PsvVitestOptions {
  /** Minimum line coverage in percent (NFR-MAINT-01). */
  coverageLines: number;
  /** Package-specific settings merged over the preset. */
  overrides?: UserConfig;
}

export declare function definePsvVitestConfig(options: PsvVitestOptions): UserConfig;
export default definePsvVitestConfig;
