'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError, type ApiErrorCode } from '../api';

/** The part of a schema from `@foodtaste/contracts` that a form needs. */
interface Schema<T> {
  safeParse(value: unknown):
    | { success: true; data: T }
    | { success: false; error: { issues: { path: PropertyKey[]; code?: string }[] } };
}

export interface FormErrors {
  /** Why the whole request failed. */
  code?: ApiErrorCode;
  /** Field name to reason. */
  fields: Record<string, string>;
}

interface Options<T> {
  schema: Schema<T>;
  read: (data: FormData) => unknown;
  send: (value: T) => Promise<void>;
  /** For errors that belong to one field, such as a wrong current password. */
  explain?: (error: ApiError) => FormErrors | undefined;
}

const none: FormErrors = { fields: {} };

/** Checks, sends once at a time, and moves focus to what went wrong. */
export function useForm<T>({ schema, read, send, explain }: Options<T>) {
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<FormErrors>(none);
  const formRef = useRef<HTMLFormElement>(null);
  const busy = useRef(false);

  useEffect(() => {
    if (pending || errors === none) return;
    const form = formRef.current;
    const target =
      form?.querySelector<HTMLElement>('[aria-invalid="true"]') ??
      form?.querySelector<HTMLElement>('[role="alert"]');
    target?.focus();
  }, [errors, pending]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;

    const parsed = schema.safeParse(read(new FormData(event.currentTarget)));
    if (!parsed.success) {
      const fields: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        fields[issue.path.join('.')] ??= issue.code ?? 'custom';
      }
      setErrors({ fields });
      return;
    }

    busy.current = true;
    setPending(true);
    setErrors(none);
    try {
      await send(parsed.data);
    } catch (error) {
      const known = error instanceof ApiError ? error : new ApiError('internal_error', 0);
      setErrors(
        explain?.(known) ?? {
          code: known.code,
          fields: Object.fromEntries(known.details.map(({ field, code }) => [field, code])),
        },
      );
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  // `post` keeps typed passwords out of the address if the form is sent before scripts load.
  return { pending, errors, formProps: { ref: formRef, onSubmit, method: 'post', noValidate: true } };
}
