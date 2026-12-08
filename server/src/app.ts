import cors from 'cors';
import express from 'express';

import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { authRoutes } from './routes/auth-routes.js';

const allowedOrigins = env.CORS_ORIGIN?.split(',').map((origin) => origin.trim()).filter(Boolean);

export const app = express();

app.disable('x-powered-by');
app.use(cors(allowedOrigins?.length ? { origin: allowedOrigins } : undefined));
app.use(express.json({ limit: '10kb' }));

app.get('/', (_req, res) => {
  res.send('Ludo Game Server is running!');
});

app.use('/api/auth', authRoutes);

app.use(notFoundHandler);
app.use(errorHandler);
