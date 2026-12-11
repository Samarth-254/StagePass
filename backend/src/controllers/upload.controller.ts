import { randomUUID } from 'crypto';
import { Request, Response } from 'express';
import fs from 'fs/promises';
import path from 'path';
import { ValidationError } from '../errors/AppError';

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

/**
 * Handles binary image uploads for event posters and persists them under /uploads.
 */
export class UploadController {
  private readonly uploadsDir: string;

  constructor(uploadsDir = path.resolve(process.cwd(), 'uploads')) {
    this.uploadsDir = uploadsDir;
  }

  async uploadImage(req: Request, res: Response): Promise<void> {
    const contentType = req.headers['content-type']?.split(';')[0].trim().toLowerCase() ?? '';
    const ext = MIME_TO_EXT[contentType];
    if (!ext) {
      throw new ValidationError('Unsupported image type. Use JPEG, PNG, WebP, or GIF.');
    }

    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      throw new ValidationError('Image file body is required.');
    }

    await fs.mkdir(this.uploadsDir, { recursive: true });
    const filename = `${randomUUID()}.${ext}`;
    await fs.writeFile(path.join(this.uploadsDir, filename), req.body);

    res.status(201).json({ imageUrl: `/uploads/${filename}` });
  }
}
