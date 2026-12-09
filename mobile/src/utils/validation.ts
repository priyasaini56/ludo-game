const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Supabase Auth's default minimum password length. */
export const MIN_PASSWORD_LENGTH = 6;
const MIN_NAME_LENGTH = 2;

export interface LoginValues {
  email: string;
  password: string;
}

export interface SignupValues {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
}

type Errors<T> = Partial<Record<keyof T, string>>;

/** Trimmed and lower-cased, so "Priya@Mail.com " and "priya@mail.com" are the same account. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateEmail(email: string): string | undefined {
  const value = normalizeEmail(email);
  if (!value) return 'Enter your email.';
  return EMAIL_PATTERN.test(value) ? undefined : "That email doesn't look right.";
}

export function validatePassword(password: string): string | undefined {
  if (!password) return 'Enter your password.';
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password needs at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  return undefined;
}

export function validateLogin(values: LoginValues): Errors<LoginValues> {
  return {
    email: validateEmail(values.email),
    password: values.password ? undefined : 'Enter your password.',
  };
}

export function validateSignup(values: SignupValues): Errors<SignupValues> {
  const name = values.fullName.trim();
  return {
    fullName: name.length < MIN_NAME_LENGTH ? 'Tell us your name.' : undefined,
    email: validateEmail(values.email),
    password: validatePassword(values.password),
    confirmPassword:
      values.confirmPassword !== values.password ? "Passwords don't match." : undefined,
  };
}
