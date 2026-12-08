const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Same phone rule as the server: optional +, then 7–15 digits once spaces, dots, dashes and brackets are removed.
const PHONE_PATTERN = /^\+?[0-9]{7,15}$/;
const PHONE_SEPARATORS = /[\s().-]/g;

/** Matches the server's minimum password length. */
export const MIN_PASSWORD_LENGTH = 6;
const MIN_NAME_LENGTH = 2;

export interface LoginValues {
  /** Email or mobile number. */
  identifier: string;
  password: string;
}

export interface SignupValues {
  fullName: string;
  /** Email or mobile number. */
  identifier: string;
  password: string;
  confirmPassword: string;
  acceptedTerms: boolean;
}

type Errors<T> = Partial<Record<keyof T, string>>;

export function validateIdentifier(identifier: string): string | undefined {
  const value = identifier.trim();
  if (!value) return 'Enter your email or mobile number.';
  if (value.includes('@')) {
    return EMAIL_PATTERN.test(value) ? undefined : "That email doesn't look right.";
  }
  return PHONE_PATTERN.test(value.replace(PHONE_SEPARATORS, '')) ? undefined : "That mobile number doesn't look right.";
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
    identifier: validateIdentifier(values.identifier),
    password: values.password ? undefined : 'Enter your password.',
  };
}

export function validateSignup(values: SignupValues): Errors<SignupValues> {
  const name = values.fullName.trim();
  return {
    fullName: name.length < MIN_NAME_LENGTH ? 'Tell us your name.' : undefined,
    identifier: validateIdentifier(values.identifier),
    password: validatePassword(values.password),
    confirmPassword:
      values.confirmPassword !== values.password ? "Passwords don't match." : undefined,
    acceptedTerms: values.acceptedTerms ? undefined : 'Please accept the Terms & Privacy Policy.',
  };
}
