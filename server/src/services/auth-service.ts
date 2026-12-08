import {
  createUser,
  DuplicateUserError,
  findPublicUserById,
  findUserByIdentifier,
} from '../repositories/user-repository.js';
import type { AuthResponse, PublicUser } from '../types/auth.js';
import { HttpError } from '../utils/http-error.js';
import { signAccessToken } from '../utils/jwt.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import type { LoginInput, SignupInput } from '../validators/auth-validators.js';

const INVALID_CREDENTIALS = 'Wrong email/mobile number or password.';

// Verified when no user matches, so a login takes the same time whether or not the account exists.
const dummyHashPromise = hashPassword('timing-equalizer-password');

export async function signup({ name, identifier, password }: SignupInput): Promise<AuthResponse> {
  const passwordHash = await hashPassword(password);

  let user: PublicUser;
  try {
    user = await createUser({
      name,
      email: identifier.kind === 'email' ? identifier.value : null,
      phone: identifier.kind === 'phone' ? identifier.value : null,
      password: passwordHash,
    });
  } catch (error) {
    if (error instanceof DuplicateUserError) {
      const field = identifier.kind === 'email' ? 'email' : 'mobile number';
      throw new HttpError(409, `An account with this ${field} already exists. Try logging in.`);
    }
    throw error;
  }

  return { user, token: await signAccessToken(user.id) };
}

export async function login({ identifier, password }: LoginInput): Promise<AuthResponse> {
  const record = await findUserByIdentifier(identifier);
  const passwordMatches = await verifyPassword(password, record?.password ?? (await dummyHashPromise));

  if (!record || !passwordMatches) throw new HttpError(401, INVALID_CREDENTIALS);

  const { password: _passwordHash, ...user } = record;
  return { user, token: await signAccessToken(user.id) };
}

export async function getCurrentUser(userId: string): Promise<PublicUser> {
  const user = await findPublicUserById(userId);
  // A valid token for a deleted account is treated as signed out.
  if (!user) throw new HttpError(401, 'Your session has ended. Please log in again.');
  return user;
}
