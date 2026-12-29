'use client';

import type { ReactNode } from 'react';
import type { FormErrors } from '../lib';
import { useErrorText, useFieldErrorText } from './errorText';
import styles from './ui.module.css';

/**
 * What went wrong with the whole form. `fields` are the ones with their own input, which shows its
 * error itself; anything else the API refused is listed here.
 */
export function FormAlert({
  errors,
  fields,
  children,
}: {
  errors: FormErrors;
  fields: string[];
  children?: ReactNode;
}) {
  const errorText = useErrorText();
  const fieldErrorText = useFieldErrorText();
  const elsewhere = Object.entries(errors.fields).filter(([field]) => !fields.includes(field));
  const shownByFields = Object.keys(errors.fields).some((field) => fields.includes(field));

  if (elsewhere.length === 0 && (shownByFields || !errors.code)) return null;

  return (
    <div className={styles.alert} role="alert" tabIndex={-1}>
      {elsewhere.length > 0
        ? elsewhere.map(([field, code]) => <p key={field}>{fieldErrorText(field, code)}</p>)
        : errors.code && <p>{errorText(errors.code)}</p>}
      {children}
    </div>
  );
}
