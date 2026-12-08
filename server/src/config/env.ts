import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(5000),
  SUPABASE_URL: z.url({ error: 'SUPABASE_URL must be your project URL, e.g. https://<project-ref>.supabase.co' }),
  /** Server-only key: bypasses table permissions, so it must never reach the app. */
  SUPABASE_SERVICE_ROLE_KEY: z
    .string({ error: 'SUPABASE_SERVICE_ROLE_KEY is missing. Copy it from Supabase → Project Settings → API Keys.' })
    .min(1, { error: 'SUPABASE_SERVICE_ROLE_KEY is empty.' }),
  JWT_SECRET: z
    .string({ error: 'JWT_SECRET is missing. Generate one as shown in .env.example.' })
    .min(32, { error: 'JWT_SECRET must be at least 32 characters long.' }),
  JWT_EXPIRES_IN: z.string().default('7d'),
  /** Comma-separated list of allowed web origins; leave empty to allow any (mobile apps don't send one). */
  CORS_ORIGIN: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const problems = parsed.error.issues.map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`);
  throw new Error(`Invalid server environment variables:\n${problems.join('\n')}`);
}

export const env = parsed.data;
