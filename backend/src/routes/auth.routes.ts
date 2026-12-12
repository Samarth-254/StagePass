import { RequestHandler, Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { validate } from '../middlewares/validate';
import { asyncHandler } from '../utils/asyncHandler';
import { loginSchema, registerSchema, updateProfileSchema } from '../validators/auth.validator';

/**
 * Creates the `/api/auth` router.
 */
export function createAuthRouter(
  authController: AuthController,
  authenticate?: RequestHandler,
): Router {
  const router = Router();

  router.post(
    '/register',
    validate(registerSchema, 'body'),
    asyncHandler((req, res) => authController.register(req, res)),
  );

  router.post(
    '/login',
    validate(loginSchema, 'body'),
    asyncHandler((req, res) => authController.login(req, res)),
  );

  if (authenticate) {
    router.patch(
      '/profile',
      authenticate,
      validate(updateProfileSchema, 'body'),
      asyncHandler((req, res) => authController.updateProfile(req, res)),
    );
  }

  return router;
}
