import { Request, Response } from 'express';
import { BookingService } from '../services/booking.service';

/**
 * Thin HTTP controller for ticket booking, user booking history, and cancellation endpoints.
 */
export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  async book(req: Request, res: Response): Promise<void> {
    const booking = await this.bookingService.bookTickets(
      req.user!.id,
      req.params.id,
      req.body.tickets,
      {
        name: req.body.attendeeName,
        email: req.body.attendeeEmail,
        phone: req.body.attendeePhone,
      },
    );
    res.status(201).json({ booking });
  }

  async getMyBookings(req: Request, res: Response): Promise<void> {
    const { page, limit } = req.query as unknown as { page: number; limit: number };
    const result = await this.bookingService.getMyBookings(req.user!.id, { page, limit });
    res.status(200).json(result);
  }

  async cancel(req: Request, res: Response): Promise<void> {
    const booking = await this.bookingService.cancelBooking(req.user!.id, req.params.id);
    res.status(200).json({ booking });
  }
}
