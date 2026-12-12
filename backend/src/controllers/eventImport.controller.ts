import { Request, Response } from 'express';
import { EventImportService } from '../services/eventImport.service';

/**
 * Thin HTTP controller for admin document-based event import endpoints.
 */
export class EventImportController {
  constructor(private readonly eventImportService: EventImportService) {}

  async preview(req: Request, res: Response): Promise<void> {
    const file = req.file
      ? {
          buffer: req.file.buffer,
          mimetype: req.file.mimetype,
          originalname: req.file.originalname,
          size: req.file.size,
        }
      : undefined;
    const result = await this.eventImportService.preview(file);
    res.status(200).json(result);
  }

  async confirm(req: Request, res: Response): Promise<void> {
    const result = await this.eventImportService.confirm(req.body.events);
    res.status(200).json(result);
  }
}
