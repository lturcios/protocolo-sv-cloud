export type DependencyName = 'db' | 'redis' | 's3';
export type DependencyStatus = 'up' | 'down';

/** A live dependency check. `check` resolves when the dependency answers and rejects otherwise. */
export interface HealthIndicator {
  readonly name: DependencyName;
  check(): Promise<void>;
}

export interface HealthReport {
  readonly status: 'ok' | 'error';
  readonly db: DependencyStatus;
  readonly redis: DependencyStatus;
  readonly s3: DependencyStatus;
}

export const HEALTH_INDICATORS = Symbol('HEALTH_INDICATORS');
export const HEALTH_TIMEOUT_MS = Symbol('HEALTH_TIMEOUT_MS');
