import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { HealthController } from '../controllers/health.controller';
import { createAuthRouter } from './auth.routes';
import { createHealthRouter } from './health.routes';

export interface ApiRouterDependencies {
  healthController: HealthController;
  authController?: AuthController;
}

/**
 * Aggregates all API route modules under `/api`.
 */
export function createApiRouter(deps: ApiRouterDependencies): Router {
  const router = Router();

  router.use('/health', createHealthRouter(deps.healthController));

  if (deps.authController) {
    router.use('/auth', createAuthRouter(deps.authController));
  }

  return router;
}
