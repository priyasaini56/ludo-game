import { useState } from 'react';

import { errorFeedback } from '@/utils/vibration-feedback';

export type FormErrors<T> = Partial<Record<keyof T, string>>;

const FALLBACK_ERROR = 'Something went wrong. Please try again.';

/** Form state, validation and submit lifecycle shared by every form screen. */
export function useForm<T extends object>(
  initialValues: T,
  validate: (values: T) => FormErrors<T>,
  onSubmit: (values: T) => Promise<void>,
) {
  const [values, setValues] = useState<T>(initialValues);
  const [errors, setErrors] = useState<FormErrors<T>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const setField =
    <K extends keyof T>(field: K) =>
    (value: T[K]) => {
      setValues((current) => ({ ...current, [field]: value }));
      setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));
      setFormError(null);
    };

  const submit = async () => {
    if (isSubmitting) return;

    const nextErrors = validate(values);
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) {
      errorFeedback();
      return;
    }

    setIsSubmitting(true);
    setFormError(null);
    try {
      await onSubmit(values);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : FALLBACK_ERROR);
      errorFeedback();
    } finally {
      setIsSubmitting(false);
    }
  };

  return { values, errors, formError, isSubmitting, setField, submit };
}
