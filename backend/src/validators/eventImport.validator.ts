import { z } from 'zod';
import { MAX_IMPORT_ROWS } from '../services/eventImport.service';

export const confirmImportSchema = z
  .object({
    events: z
      .array(z.record(z.string(), z.unknown()))
      .min(1, 'At least one event is required')
      .max(MAX_IMPORT_ROWS, `Maximum ${MAX_IMPORT_ROWS} events allowed per import`),
  })
  .strict();
