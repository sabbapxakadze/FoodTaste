'use client';

import { useId, type SelectHTMLAttributes } from 'react';
import { useFieldErrorText } from './errorText';
import styles from './ui.module.css';

export function SelectField({
  label,
  hint,
  error,
  children,
  ...props
}: {
  label: string;
  hint?: string;
  /** Reason code from the schema or the API. */
  error?: string;
} & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  const errorText = useFieldErrorText();
  const described = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ');
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.selectWrap}>
        <select
          id={id}
          className={styles.input}
          aria-invalid={error ? true : undefined}
          aria-describedby={described || undefined}
          {...props}
        >
          {children}
        </select>
        <svg className={styles.chevron} viewBox="0 0 24 24" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </div>
      {error && (
        <p id={`${id}-error`} className={styles.error}>
          {errorText(props.name ?? '', error)}
        </p>
      )}
      {hint && (
        <p id={`${id}-hint`} className={styles.hint}>
          {hint}
        </p>
      )}
    </div>
  );
}
