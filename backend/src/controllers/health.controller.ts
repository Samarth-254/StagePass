import { Request, Response } from 'express';
import { Clock } from '../utils/clock';

/**
 * Handles health check requests, reporting service liveness and current timestamp.
 */
export class HealthController {
  constructor(private readonly clock: Clock) {}

  getHealth(_req: Request, res: Response): void {
    res.status(200).json({
      status: 'ok',
      timestamp: this.clock.now().toISOString(),
    });
  }
}
