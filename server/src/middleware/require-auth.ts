import type { NextFunction, Request, Response } from 'express';

import { HttpError } from '../utils/http-error.js';
import { verifyAccessToken } from '../utils/jwt.js';

declare global {
  namespace Express {
    interface Locals {
      /** Set by `requireAuth` from a verified token; never taken from the request body. */
      userId: string;
    }
  }
}

const BEARER_PREFIX = 'Bearer ';

/** Rejects the request unless it carries a valid `Authorization: Bearer <token>` header. */
export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  const token = header?.startsWith(BEARER_PREFIX) ? header.slice(BEARER_PREFIX.length) : null;
  const userId = token ? await verifyAccessToken(token) : null;

  if (!userId) throw new HttpError(401, 'Please log in to continue.');

  res.locals.userId = userId;
  next();
}
