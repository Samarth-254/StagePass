import { Request, Response } from 'express';
import { EventService, SearchEventsInput } from '../services/event.service';

/**
 * Thin HTTP controller for event catalog, search, and capacity management endpoints.
 */
export class EventController {
  constructor(private readonly eventService: EventService) {}

  async create(req: Request, res: Response): Promise<void> {
    const event = await this.eventService.createEvent(req.body);
    res.status(201).json({ event });
  }

  async list(req: Request, res: Response): Promise<void> {
    const { page, limit, cursor } = req.query as unknown as {
      page?: number;
      limit: number;
      cursor?: string;
    };
    const result = await this.eventService.listEvents({ page, limit, cursor });
    res.status(200).json(result);
  }

  async search(req: Request, res: Response): Promise<void> {
    const query = req.query as unknown as SearchEventsInput;
    const result = await this.eventService.searchEvents(query);
    res.status(200).json(result);
  }

  async getById(req: Request, res: Response): Promise<void> {
    const event = await this.eventService.getEventById(req.params.id);
    res.status(200).json({ event });
  }

  async update(req: Request, res: Response): Promise<void> {
    const event = await this.eventService.updateEvent(req.params.id, req.body);
    res.status(200).json({ event });
  }

  async remove(req: Request, res: Response): Promise<void> {
    await this.eventService.deleteEvent(req.params.id);
    res.status(204).send();
  }

  async addSeats(req: Request, res: Response): Promise<void> {
    const event = await this.eventService.addSeats(req.params.id, req.body.seats);
    res.status(200).json({ event });
  }
}
