import { supabase } from '../config/supabase.js';
import type { Identifier, PublicUser, UserRecord } from '../types/auth.js';
import type { TablesInsert } from '../types/database.types.js';

export type NewUser = Required<Omit<TablesInsert<'users'>, 'id'>>;

const PUBLIC_COLUMNS = 'id, name, email, phone';
const ALL_COLUMNS = `${PUBLIC_COLUMNS}, password`;
const UNIQUE_VIOLATION = '23505';

/** Thrown when the email or phone is already registered (caught by the unique constraints). */
export class DuplicateUserError extends Error {
  constructor() {
    super('A user with this email or phone already exists.');
    this.name = 'DuplicateUserError';
  }
}

function databaseError(operation: string, error: { message: string; code?: string }): Error {
  return new Error(`users.${operation} failed (${error.code ?? 'unknown'}): ${error.message}`);
}

/** Finds a user by email or phone in one indexed lookup (both columns are unique). */
export async function findUserByIdentifier(identifier: Identifier): Promise<UserRecord | null> {
  const { data, error } = await supabase
    .from('users')
    .select(ALL_COLUMNS)
    .eq(identifier.kind, identifier.value)
    .maybeSingle();
  if (error) throw databaseError('findByIdentifier', error);
  return data;
}

export async function findPublicUserById(id: string): Promise<PublicUser | null> {
  const { data, error } = await supabase.from('users').select(PUBLIC_COLUMNS).eq('id', id).maybeSingle();
  if (error) throw databaseError('findById', error);
  return data;
}

/** Inserts a user and returns its public fields in a single request. */
export async function createUser(user: NewUser): Promise<PublicUser> {
  const { data, error } = await supabase.from('users').insert(user).select(PUBLIC_COLUMNS).single();
  if (error?.code === UNIQUE_VIOLATION) throw new DuplicateUserError();
  if (error) throw databaseError('create', error);
  return data;
}
