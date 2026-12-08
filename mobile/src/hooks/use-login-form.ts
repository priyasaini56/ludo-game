import { useState } from 'react';

import { errorFeedback } from '@/utils/haptics';
import { validateEmail, validatePassword } from '@/utils/validation';

export interface LoginValues {
  email: string;
  password: string;
}

export type LoginField = keyof LoginValues;

type LoginErrors = Partial<Record<LoginField, string>>;

const INITIAL_VALUES: LoginValues = { email: '', password: '' };
const FALLBACK_ERROR = 'Something went wrong. Please try again.';

function validate(values: LoginValues): LoginErrors {
  const errors: LoginErrors = {};
  const email = validateEmail(values.email);
  const password = validatePassword(values.password);
  if (email) errors.email = email;
  if (password) errors.password = password;
  return errors;
}

/** Login form state, validation and submit lifecycle; the caller supplies the auth request. */
export function useLoginForm(onSubmit: (values: LoginValues) => Promise<void>) {
  const [values, setValues] = useState<LoginValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<LoginErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const setField = (field: LoginField) => (text: string) => {
    setValues((current) => ({ ...current, [field]: text }));
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));
    setFormError(null);
  };

  const submit = async () => {
    if (isSubmitting) return;

    const nextErrors = validate(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      errorFeedback();
      return;
    }

    setIsSubmitting(true);
    setFormError(null);
    try {
      await onSubmit({ email: values.email.trim(), password: values.password });
    } catch (error) {
      setFormError(error instanceof Error ? error.message : FALLBACK_ERROR);
      errorFeedback();
    } finally {
      setIsSubmitting(false);
    }
  };

  return { values, errors, formError, isSubmitting, setField, submit };
}
