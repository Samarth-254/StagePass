import { Router } from 'express';
import { HealthController } from '../controllers/health.controller';

/**
 * Creates the health check router.
 */
export function createHealthRouter(healthController: HealthController): Router {
  const router = Router();

  router.get('/', (req, res) => healthController.getHealth(req, res));

  return router;
}
