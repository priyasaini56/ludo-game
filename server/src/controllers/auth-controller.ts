import type { Request, Response } from 'express';

import * as authService from '../services/auth-service.js';
import type { AuthResponse, PublicUser } from '../types/auth.js';
import { loginSchema, signupSchema } from '../validators/auth-validators.js';

export async function signup(req: Request, res: Response<AuthResponse>): Promise<void> {
  const input = signupSchema.parse(req.body);
  res.status(201).json(await authService.signup(input));
}

export async function login(req: Request, res: Response<AuthResponse>): Promise<void> {
  const input = loginSchema.parse(req.body);
  res.json(await authService.login(input));
}

export async function me(_req: Request, res: Response<{ user: PublicUser }>): Promise<void> {
  res.json({ user: await authService.getCurrentUser(res.locals.userId) });
}
