import { Request, Response } from 'express';
import { BookingStatus } from '../models/booking.model';
import { AdminService } from '../services/admin.service';

/**
 * Thin HTTP controller for admin analytics and attendee booking inspection.
 */
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  async getAnalytics(_req: Request, res: Response): Promise<void> {
    const analytics = await this.adminService.getAnalytics();
    res.status(200).json({ analytics });
  }

  async listBookings(req: Request, res: Response): Promise<void> {
    const { eventId, status, page, limit } = req.query as unknown as {
      eventId?: string;
      status?: BookingStatus;
      page: number;
      limit: number;
    };
    const result = await this.adminService.listBookings({ eventId, status, page, limit });
    res.status(200).json(result);
  }
}
