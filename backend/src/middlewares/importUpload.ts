import { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { AppError, ValidationError } from '../errors/AppError';
import { MAX_IMPORT_FILE_BYTES } from '../services/eventImport.service';

const ALLOWED_MIME_TYPES = new Set(['application/pdf', 'image/png', 'image/jpeg']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMPORT_FILE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(
        new ValidationError(
          'Unsupported file type. Upload a PDF, PNG, or JPEG file.',
          undefined,
          'UNSUPPORTED_FILE_TYPE',
        ),
      );
      return;
    }
    cb(null, true);
  },
}).single('file');

/**
 * Multer memory-upload middleware for document import, mapping upload errors to AppError.
 */
export function importFileUpload(req: Request, res: Response, next: NextFunction): void {
  upload(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        next(new AppError(413, 'FILE_TOO_LARGE', 'File size must not exceed 10 MB.'));
        return;
      }
      next(new ValidationError(err.message, undefined, 'VALIDATION_ERROR'));
      return;
    }
    next(err);
  });
}
