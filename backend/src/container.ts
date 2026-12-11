import { env } from './config/env';
import { HealthController } from './controllers/health.controller';
import { Clock, SystemClock } from './utils/clock';

export interface AppContainer {
  clock: Clock;
  healthController: HealthController;
  corsOrigin: string;
}

/**
 * Composition root wiring infrastructure, models, services, and controllers.
 */
export function createContainer(): AppContainer {
  const clock = new SystemClock();
  const healthController = new HealthController(clock);

  return {
    clock,
    healthController,
    corsOrigin: env.CORS_ORIGIN,
  };
}
