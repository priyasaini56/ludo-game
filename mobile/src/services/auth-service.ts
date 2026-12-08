import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { ApiError, apiRequest } from '@/services/api-client';
import type { LoginValues, SignupValues } from '@/utils/validation';

/** Mirrors the server's public user (never includes the password). */
export interface User {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
}

interface AuthResponse {
  user: User;
  token: string;
}

const TOKEN_KEY = 'ludo-arena.auth-token';

// Signed-in user for this app session, so screens don't refetch it after login.
let currentUser: User | null = null;

// expo-secure-store has no web implementation; the browser build falls back to localStorage.
const tokenStorage = {
  save(token: string): Promise<void> {
    if (Platform.OS === 'web') {
      globalThis.localStorage?.setItem(TOKEN_KEY, token);
      return Promise.resolve();
    }
    return SecureStore.setItemAsync(TOKEN_KEY, token);
  },
  read(): Promise<string | null> {
    if (Platform.OS === 'web') return Promise.resolve(globalThis.localStorage?.getItem(TOKEN_KEY) ?? null);
    return SecureStore.getItemAsync(TOKEN_KEY);
  },
  clear(): Promise<void> {
    if (Platform.OS === 'web') {
      globalThis.localStorage?.removeItem(TOKEN_KEY);
      return Promise.resolve();
    }
    return SecureStore.deleteItemAsync(TOKEN_KEY);
  },
};

async function startSession({ user, token }: AuthResponse): Promise<User> {
  await tokenStorage.save(token);
  currentUser = user;
  return user;
}

export async function signUp({ fullName, identifier, password }: SignupValues): Promise<User> {
  const response = await apiRequest<AuthResponse>('/api/auth/signup', {
    method: 'POST',
    body: { name: fullName.trim(), identifier: identifier.trim(), password },
  });
  return startSession(response);
}

export async function logIn({ identifier, password }: LoginValues): Promise<User> {
  const response = await apiRequest<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: { identifier: identifier.trim(), password },
  });
  return startSession(response);
}

/** The signed-in user, if login, sign-up or `restoreSession` already ran in this app session. */
export function getCachedUser(): User | null {
  return currentUser;
}

/**
 * Loads the user for a saved token. Returns null when there's no token, it has expired,
 * or the server can't be reached (the token is kept in that last case so the next launch can retry).
 */
export async function restoreSession(): Promise<User | null> {
  if (currentUser) return currentUser;
  const token = await tokenStorage.read();
  if (!token) return null;

  try {
    const { user } = await apiRequest<{ user: User }>('/api/auth/me', { token });
    currentUser = user;
    return user;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) await tokenStorage.clear();
    return null;
  }
}

export async function logOut(): Promise<void> {
  currentUser = null;
  await tokenStorage.clear();
}
