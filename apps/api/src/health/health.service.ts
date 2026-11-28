import { Inject, Injectable } from '@nestjs/common';

import {
  HEALTH_INDICATORS,
  HEALTH_TIMEOUT_MS,
  type DependencyName,
  type DependencyStatus,
  type HealthIndicator,
  type HealthReport,
} from './health.types.js';

@Injectable()
export class HealthService {
  // Explicit @Inject tokens: Vitest (esbuild) does not emit decorator type metadata.
  constructor(
    @Inject(HEALTH_INDICATORS) private readonly indicators: readonly HealthIndicator[],
    @Inject(HEALTH_TIMEOUT_MS) private readonly timeoutMs: number,
  ) {}

  async check(): Promise<HealthReport> {
    const results = await Promise.all(
      this.indicators.map(
        async (indicator) => [indicator.name, await this.probe(indicator)] as const,
      ),
    );
    const statuses = new Map<DependencyName, DependencyStatus>(results);
    const db = statuses.get('db') ?? 'down';
    const redis = statuses.get('redis') ?? 'down';
    const s3 = statuses.get('s3') ?? 'down';
    const allUp = db === 'up' && redis === 'up' && s3 === 'up';
    return { status: allUp ? 'ok' : 'error', db, redis, s3 };
  }

  private async probe(indicator: HealthIndicator): Promise<DependencyStatus> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        reject(new Error(`${indicator.name} health check timed out`));
      }, this.timeoutMs);
    });
    try {
      await Promise.race([indicator.check(), timeout]);
      return 'up';
    } catch {
      return 'down';
    } finally {
      clearTimeout(timer);
    }
  }
}
