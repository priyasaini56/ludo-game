import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';

import * as authController from '../controllers/auth-controller.js';
import { requireAuth } from '../middleware/require-auth.js';

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

// Slows down password guessing and mass sign-ups from a single address.
const credentialsLimiter = rateLimit({
  windowMs: RATE_LIMIT_WINDOW_MS,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: { message: 'Too many attempts. Please wait a few minutes and try again.' } },
});

export const authRoutes = Router();

authRoutes.post('/signup', credentialsLimiter, authController.signup);
authRoutes.post('/login', credentialsLimiter, authController.login);
authRoutes.get('/me', requireAuth, authController.me);
