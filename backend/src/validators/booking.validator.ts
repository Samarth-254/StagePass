import { z } from 'zod';
import { paginationQueryFields, validateExclusivePageOrCursor } from './pagination.validator';

export const bookTicketsSchema = z
  .object({
    tickets: z
      .number({
        error: (iss) =>
          iss.input === undefined ? 'tickets is required' : 'tickets must be an integer',
      })
      .int('tickets must be an integer')
      .min(1, 'tickets must be at least 1')
      .max(100000, 'tickets must not exceed 100000'),
    attendeeName: z.string().trim().min(2).max(100).optional(),
    attendeeEmail: z.string().trim().email().optional(),
    attendeePhone: z.string().trim().min(7).max(20).optional(),
    verificationToken: z.string().min(1).optional(),
  })
  .strict();

export const sendOtpSchema = z
  .object({
    eventId: z.string().uuid('Invalid eventId'),
    email: z.string().trim().email('Invalid email address').toLowerCase(),
  })
  .strict();

export const verifyOtpSchema = z
  .object({
    eventId: z.string().uuid('Invalid eventId'),
    email: z.string().trim().email('Invalid email address').toLowerCase(),
    code: z.string().trim().regex(/^\d{6}$/, 'Verification code must be 6 digits'),
  })
  .strict();

export const bookingIdParamSchema = z.object({
  id: z.string().uuid('Invalid booking ID'),
});

export const myBookingsQuerySchema = z
  .object(paginationQueryFields)
  .superRefine(validateExclusivePageOrCursor);
