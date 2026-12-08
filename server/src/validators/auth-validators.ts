import { z } from 'zod';

import type { Identifier } from '../types/auth.js';

export const MIN_PASSWORD_LENGTH = 6;
// Caps the work a single request can make the password hasher do.
const MAX_PASSWORD_LENGTH = 128;

const PHONE_PATTERN = /^\+?[0-9]{7,15}$/;
const PHONE_SEPARATORS = /[\s().-]/g;

/** Accepts an email or a phone number and normalizes it so the same person always matches one row. */
const identifierSchema = z
  .string({ error: 'Enter your email or mobile number.' })
  .trim()
  .min(1, { error: 'Enter your email or mobile number.' })
  .max(254, { error: 'That email or mobile number is too long.' })
  .transform((raw, context): Identifier => {
    if (raw.includes('@')) {
      const email = raw.toLowerCase();
      if (!z.email().safeParse(email).success) {
        context.addIssue({ code: 'custom', message: "That email doesn't look right." });
        return z.NEVER;
      }
      return { kind: 'email', value: email };
    }

    const phone = raw.replace(PHONE_SEPARATORS, '');
    if (!PHONE_PATTERN.test(phone)) {
      context.addIssue({ code: 'custom', message: "That mobile number doesn't look right." });
      return z.NEVER;
    }
    return { kind: 'phone', value: phone };
  });

const passwordSchema = z
  .string({ error: 'Enter your password.' })
  .min(MIN_PASSWORD_LENGTH, { error: `Password needs at least ${MIN_PASSWORD_LENGTH} characters.` })
  .max(MAX_PASSWORD_LENGTH, { error: `Password can be at most ${MAX_PASSWORD_LENGTH} characters.` });

export const signupSchema = z.object({
  name: z
    .string({ error: 'Tell us your name.' })
    .trim()
    .min(2, { error: 'Tell us your name.' })
    .max(60, { error: 'Name can be at most 60 characters.' }),
  identifier: identifierSchema,
  password: passwordSchema,
});

export const loginSchema = z.object({
  identifier: identifierSchema,
  // Login only checks presence: length rules belong to sign-up, and a precise rule here would leak hints.
  password: z.string({ error: 'Enter your password.' }).min(1, { error: 'Enter your password.' }).max(MAX_PASSWORD_LENGTH),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
