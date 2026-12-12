import express, { RequestHandler, Router } from 'express';
import { UploadController } from '../controllers/upload.controller';
import { authorize } from '../middlewares/auth';
import { asyncHandler } from '../utils/asyncHandler';

/**
 * Creates the `/api/uploads` router for admin image uploads.
 */
export function createUploadRouter(
  uploadController: UploadController,
  authenticate: RequestHandler,
): Router {
  const router = Router();

  router.post(
    '/image',
    authenticate,
    authorize('admin'),
    express.raw({
      type: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'],
      limit: '3mb',
    }),
    asyncHandler((req, res) => uploadController.uploadImage(req, res)),
  );

  return router;
}
