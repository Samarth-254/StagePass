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
  'image/avif': 'avif',
};

function matchesImageMagicBytes(buf: Buffer, mime: string): boolean {
  if (mime === 'image/jpeg') {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === 'image/png') {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (mime === 'image/gif') {
    const header = buf.subarray(0, 6).toString('ascii');
    return header === 'GIF87a' || header === 'GIF89a';
  }
  if (mime === 'image/webp') {
    return (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mime === 'image/avif') {
    if (buf.length < 12 || buf.subarray(4, 8).toString('ascii') !== 'ftyp') {
      return false;
    }
    const brandWindow = buf.subarray(8, Math.min(buf.length, 64)).toString('ascii');
    return brandWindow.includes('avif') || brandWindow.includes('avis');
  }
  return false;
}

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
      throw new ValidationError('Unsupported image type. Use JPEG, PNG, WebP, GIF, or AVIF.');
    }

    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      throw new ValidationError('Image file body is required.');
    }

    if (!matchesImageMagicBytes(req.body, contentType)) {
      throw new ValidationError('Uploaded file content does not match a valid image format.');
    }

    await fs.mkdir(this.uploadsDir, { recursive: true });
    const filename = `${randomUUID()}.${ext}`;
    await fs.writeFile(path.join(this.uploadsDir, filename), req.body);

    res.status(201).json({ imageUrl: `/uploads/${filename}` });
  }
}
