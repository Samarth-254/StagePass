import { z } from 'zod';

export const bookTicketsSchema = z
  .object({
    tickets: z
      .number({
        required_error: 'tickets is required',
        invalid_type_error: 'tickets must be an integer',
      })
      .int('tickets must be an integer')
      .min(1, 'tickets must be at least 1')
      .max(100000, 'tickets must not exceed 100000'),
  })
  .strict();

export const bookingIdParamSchema = z.object({
  id: z.string().uuid('Invalid booking ID'),
});

export const myBookingsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
