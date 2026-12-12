import { Request, Response } from 'express';
import { AuthService } from '../services/auth.service';

/**
 * Thin HTTP controller for user registration and login endpoints.
 */
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  async register(req: Request, res: Response): Promise<void> {
    const user = await this.authService.register(req.body);
    res.status(201).json({ user });
  }

  async login(req: Request, res: Response): Promise<void> {
    const result = await this.authService.login(req.body);
    res.status(200).json(result);
  }

  async updateProfile(req: Request, res: Response): Promise<void> {
    const user = await this.authService.updateProfile(req.user!.id, {
      name: req.body.name,
      phone: req.body.phone,
    });
    res.status(200).json({ user });
  }
}
