import { Module, type DynamicModule, type FactoryProvider, type Provider } from '@nestjs/common';

import { HealthController } from './health.controller.js';
import { HealthService } from './health.service.js';
import { HEALTH_INDICATORS, HEALTH_TIMEOUT_MS, type HealthIndicator } from './health.types.js';

type IndicatorList = readonly HealthIndicator[];

export interface HealthModuleOptions {
  /** Fixed indicators (tests) or a factory resolved from injected clients (app). */
  readonly indicators: IndicatorList | Omit<FactoryProvider<IndicatorList>, 'provide'>;
  readonly timeoutMs: number;
}

const isFixedList = (indicators: HealthModuleOptions['indicators']): indicators is IndicatorList =>
  Array.isArray(indicators);

@Module({})
export class HealthModule {
  static register(options: HealthModuleOptions): DynamicModule {
    const { indicators } = options;
    const indicatorsProvider: Provider = isFixedList(indicators)
      ? { provide: HEALTH_INDICATORS, useValue: indicators }
      : { provide: HEALTH_INDICATORS, ...indicators };
    return {
      module: HealthModule,
      controllers: [HealthController],
      providers: [
        indicatorsProvider,
        { provide: HEALTH_TIMEOUT_MS, useValue: options.timeoutMs },
        HealthService,
      ],
    };
  }
}
