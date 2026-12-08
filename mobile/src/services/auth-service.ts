import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { apiRequest } from '@/services/api-client';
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

 function saveToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    globalThis.localStorage?.setItem(TOKEN_KEY, token);
    return Promise.resolve();
  }
  return SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function signUp({ fullName, identifier, password }: SignupValues): Promise<User> {
  const { user, token } = await apiRequest<AuthResponse>('/api/auth/signup', {
    method: 'POST',
    body: { name: fullName.trim(), identifier: identifier.trim(), password },
  });
  await saveToken(token);
  return user;
}

export async function logIn({ identifier, password }: LoginValues): Promise<User> {
  const { user, token } = await apiRequest<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: { identifier: identifier.trim(), password },
  });
  await saveToken(token);
  return user;
}
