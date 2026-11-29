import type { UserConfig } from 'vitest/config';

export interface PsvVitestOptions {
  /** Minimum line coverage in percent (NFR-MAINT-01). */
  coverageLines: number;
  /** Package-specific settings merged over the preset. */
  overrides?: UserConfig;
}

declare module 'vitest' {
  interface ProvidedContext {
    /** fast-check seed: FC_SEED or 42 (docs/12). Read it with `inject('fcSeed')`. */
    fcSeed: number;
  }
}

export declare function definePsvVitestConfig(options: PsvVitestOptions): UserConfig;
export default definePsvVitestConfig;
