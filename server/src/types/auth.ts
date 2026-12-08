import type { Tables } from './database.types.js';

/** A user as stored in the database, including the password hash. Never send this to a client. */
export type UserRecord = Tables<'users'>;

/** The user fields that are safe to return in API responses. */
export type PublicUser = Omit<UserRecord, 'password'>;

/** Sign-up and login accept one field that holds either an email or a phone number. */
export type Identifier = { kind: 'email'; value: string } | { kind: 'phone'; value: string };

export interface AuthResponse {
  user: PublicUser;
  token: string;
}
