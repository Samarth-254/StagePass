import { z } from 'zod';

export const adminBookingsQuerySchema = z.object({
  eventId: z.string().uuid('Invalid eventId').optional(),
  status: z.enum(['confirmed', 'cancelled']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
