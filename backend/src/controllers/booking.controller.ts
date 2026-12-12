import { Request, Response } from 'express';
import { BookingService } from '../services/booking.service';
import { OtpService } from '../services/otp.service';

/**
 * Thin HTTP controller for ticket booking, user booking history, and cancellation endpoints.
 */
export class BookingController {
  constructor(
    private readonly bookingService: BookingService,
    private readonly otpService?: OtpService,
  ) {}

  async sendOtp(req: Request, res: Response): Promise<void> {
    if (!this.otpService) {
      throw new Error('OTP service is not configured');
    }
    await this.otpService.sendBookingOtp(req.user!.id, req.body.eventId, req.body.email);
    res.status(200).json({ sent: true });
  }

  async verifyOtp(req: Request, res: Response): Promise<void> {
    if (!this.otpService) {
      throw new Error('OTP service is not configured');
    }
    const verificationToken = this.otpService.verifyBookingOtp(
      req.user!.id,
      req.body.eventId,
      req.body.email,
      req.body.code,
    );
    res.status(200).json({ verified: true, verificationToken });
  }

  async book(req: Request, res: Response): Promise<void> {
    const idempotencyKey = req.header('Idempotency-Key');
    const { booking, replayed } = await this.bookingService.bookTicketsIdempotent(
      req.user!.id,
      req.params.id,
      req.body.tickets,
      {
        name: req.body.attendeeName,
        email: req.body.attendeeEmail,
        phone: req.body.attendeePhone,
        verificationToken: req.body.verificationToken,
      },
      idempotencyKey,
    );
    if (replayed) {
      res.setHeader('Idempotent-Replay', 'true');
    }
    res.status(201).json({ booking });
  }

  async getMyBookings(req: Request, res: Response): Promise<void> {
    const { page, limit, cursor } = req.query as unknown as {
      page?: number;
      limit: number;
      cursor?: string;
    };
    const result = await this.bookingService.getMyBookings(req.user!.id, {
      page,
      limit,
      cursor,
    });
    res.status(200).json(result);
  }

  async cancel(req: Request, res: Response): Promise<void> {
    const booking = await this.bookingService.cancelBooking(req.user!.id, req.params.id);
    res.status(200).json({ booking });
  }
}
