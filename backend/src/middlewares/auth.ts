import { NextFunction, Request, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import { ForbiddenError, UnauthorizedError } from '../errors/AppError';
import { UserRepository, UserRole } from '../models/user.model';

export interface AuthenticatedUser {
  id: string;
  role: UserRole;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthenticatedUser;
  }
}

interface JwtPayloadShape {
  sub?: unknown;
  role?: unknown;
}

/**
 * Builds an Express middleware that verifies a Bearer JWT and confirms the user still exists.
 */
export function createAuthenticate(userModel: UserRepository, jwtSecret: string): RequestHandler {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }

    let payload: JwtPayloadShape;
    try {
      payload = jwt.verify(token, jwtSecret) as JwtPayloadShape;
    } catch {
      next(new UnauthorizedError('Invalid or expired token'));
      return;
    }

    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (typeof payload.sub !== 'string' || !uuidRegex.test(payload.sub)) {
      next(new UnauthorizedError('Invalid token payload'));
      return;
    }

    try {
      const user = await userModel.findById(payload.sub);
      if (!user) {
        next(new UnauthorizedError('User no longer exists'));
        return;
      }

      req.user = { id: user.id, role: user.role };
      next();
    } catch (err) {
      next(err);
    }
  };
}

/**
 * Builds an Express middleware that restricts access to users holding one of the allowed roles.
 */
export function authorize(...roles: UserRole[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }

    if (!roles.includes(req.user.role)) {
      next(new ForbiddenError('Insufficient permissions'));
      return;
    }

    next();
  };
}
