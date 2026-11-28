import { Controller, Get, Inject, ServiceUnavailableException } from '@nestjs/common';

import { HealthService } from './health.service.js';
import type { HealthReport } from './health.types.js';

@Controller('health')
export class HealthController {
  constructor(@Inject(HealthService) private readonly health: HealthService) {}

  /** 200 when db, redis and s3 answer; 503 with the same body otherwise. */
  @Get()
  async check(): Promise<HealthReport> {
    const report = await this.health.check();
    if (report.status !== 'ok') throw new ServiceUnavailableException(report);
    return report;
  }
}
