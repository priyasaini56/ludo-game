const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Matches the Supabase Auth default minimum password length. */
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
  acceptedTerms: boolean;
}

type Errors<T> = Partial<Record<keyof T, string>>;

export function validateEmail(email: string): string | undefined {
  const value = email.trim();
  if (!value) return 'Enter your email to continue.';
  if (!EMAIL_PATTERN.test(value)) return "That email doesn't look right.";
  return undefined;
}

export function validatePassword(password: string): string | undefined {
  if (!password) return 'Enter your password.';
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password needs at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  return undefined;
}

export function validateLogin(values: LoginValues): Errors<LoginValues> {
  return { email: validateEmail(values.email), password: validatePassword(values.password) };
}

export function validateSignup(values: SignupValues): Errors<SignupValues> {
  const name = values.fullName.trim();
  return {
    fullName: name.length < MIN_NAME_LENGTH ? 'Tell us your name.' : undefined,
    email: validateEmail(values.email),
    password: validatePassword(values.password),
    confirmPassword:
      values.confirmPassword !== values.password ? "Passwords don't match." : undefined,
    acceptedTerms: values.acceptedTerms ? undefined : 'Please accept the Terms & Privacy Policy.',
  };
}
