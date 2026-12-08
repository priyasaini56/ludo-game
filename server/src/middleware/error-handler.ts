import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

import { HttpError } from '../utils/http-error.js';

/** Every error response has this shape. */
export interface ErrorResponse {
  error: {
    message: string;
    /** Per-field messages for validation errors, keyed by request field name. */
    fields?: Record<string, string>;
  };
}

function hasStatus(error: unknown): error is { status: number; type?: string } {
  return typeof error === 'object' && error !== null && 'status' in error && typeof error.status === 'number';
}

export function notFoundHandler(_req: Request, res: Response<ErrorResponse>): void {
  res.status(404).json({ error: { message: 'Not found.' } });
}

// Express recognizes error handlers by their four parameters, so `_next` must stay.
export function errorHandler(error: unknown, req: Request, res: Response<ErrorResponse>, _next: NextFunction): void {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: { message: error.message } });
    return;
  }

  if (error instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of error.issues) {
      const field = issue.path.join('.') || 'body';
      fields[field] ??= issue.message;
    }
    res.status(400).json({ error: { message: error.issues[0]?.message ?? 'Invalid request.', fields } });
    return;
  }

  // Malformed or oversized JSON bodies from express.json().
  if (hasStatus(error) && error.status >= 400 && error.status < 500) {
    const message = error.type === 'entity.too.large' ? 'Request is too large.' : 'Invalid request body.';
    res.status(error.status).json({ error: { message } });
    return;
  }

  // Log only what's needed to debug; request bodies may contain passwords.
  console.error(
    JSON.stringify({
      level: 'error',
      method: req.method,
      path: req.path,
      error: error instanceof Error ? { name: error.name, message: error.message } : String(error),
    }),
  );
  res.status(500).json({ error: { message: 'Something went wrong on our side. Please try again.' } });
}
