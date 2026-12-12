import { z } from 'zod';
import { paginationQueryFields, validateExclusivePageOrCursor } from './pagination.validator';

const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'] as const;

const hasMaxTwoDecimals = (val: number): boolean => {
  const rounded = Math.round(val * 100) / 100;
  return Math.abs(val - rounded) <= 1e-9;
};

const eventCodeSchema = z
  .string()
  .trim()
  .min(2, 'eventCode must be 2 to 30 characters')
  .max(30, 'eventCode must be 2 to 30 characters')
  .regex(/^[A-Za-z0-9_-]+$/, 'eventCode may only contain letters, numbers, - and _')
  .transform((val) => val.toUpperCase());

const ticketPriceSchema = z
  .number()
  .finite()
  .min(0, 'ticketPrice must be >= 0')
  .max(99999999.99, 'ticketPrice exceeds maximum allowed value')
  .refine(hasMaxTwoDecimals, 'ticketPrice must have at most 2 decimal places');

export const eventIdParamSchema = z.object({
  id: z.string().uuid('Invalid event ID'),
});

const imageUrlSchema = z
  .string()
  .trim()
  .max(1000, 'imageUrl is too long')
  .refine(
    (val) => val.startsWith('/uploads/') || /^https?:\/\//i.test(val),
    'imageUrl must be an /uploads/ path or http(s) URL',
  );

const descriptionSchema = z.string().trim().max(2000, 'description must be at most 2000 characters');

export const createEventSchema = z
  .object({
    eventCode: eventCodeSchema,
    name: z.string().trim().min(1, 'name is required').max(200),
    venue: z.string().trim().min(1, 'venue is required').max(200),
    category: z.enum(CATEGORIES),
    dateTime: z.string().datetime({ offset: true, message: 'dateTime must be ISO 8601 with timezone offset' }),
    ticketPrice: ticketPriceSchema,
    totalSeats: z.number().int().min(1).max(100000),
    imageUrl: imageUrlSchema.nullable().optional(),
    description: descriptionSchema.nullable().optional(),
  })
  .strict();

export const updateEventSchema = z
  .object({
    eventCode: eventCodeSchema.optional(),
    name: z.string().trim().min(1).max(200).optional(),
    venue: z.string().trim().min(1).max(200).optional(),
    category: z.enum(CATEGORIES).optional(),
    dateTime: z
      .string()
      .datetime({ offset: true, message: 'dateTime must be ISO 8601 with timezone offset' })
      .optional(),
    ticketPrice: ticketPriceSchema.optional(),
    imageUrl: imageUrlSchema.nullable().optional(),
    description: descriptionSchema.nullable().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one updatable field must be provided',
  });

export const listEventsQuerySchema = z
  .object(paginationQueryFields)
  .superRefine(validateExclusivePageOrCursor);

export const searchEventsQuerySchema = z
  .object({
    name: z.string().trim().min(1).optional(),
    venue: z.string().trim().min(1).optional(),
    category: z
      .string()
      .trim()
      .toLowerCase()
      .pipe(z.enum(CATEGORIES))
      .optional(),
    dateFrom: z
      .string()
      .datetime({ offset: true, message: 'dateFrom must be ISO 8601 with timezone offset' })
      .optional(),
    dateTo: z
      .string()
      .datetime({ offset: true, message: 'dateTo must be ISO 8601 with timezone offset' })
      .optional(),
    minPrice: z.coerce.number().finite().min(0).refine(hasMaxTwoDecimals, 'Max 2 decimals').optional(),
    maxPrice: z.coerce.number().finite().min(0).refine(hasMaxTwoDecimals, 'Max 2 decimals').optional(),
    ...paginationQueryFields,
  })
  .superRefine(validateExclusivePageOrCursor);

export const addSeatsSchema = z
  .object({
    seats: z.number().int().min(1).max(10000),
  })
  .strict();
