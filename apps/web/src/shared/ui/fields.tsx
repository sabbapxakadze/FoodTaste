'use client';

import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { useFieldErrorText } from './errorText';
import styles from './ui.module.css';

interface FieldProps {
  label: string;
  name: string;
  hint?: string;
  /** Reason code from the schema or the API. */
  error?: string;
}

/** Ties the label, the hint and the error to one input. */
function useField(name: string, hint?: string, error?: string) {
  const id = useId();
  const errorText = useFieldErrorText();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;

  return {
    input: {
      id,
      name,
      'aria-invalid': error ? true : undefined,
      'aria-describedby': [errorId, hintId].filter(Boolean).join(' ') || undefined,
    },
    below: (
      <>
        {error && (
          <p id={errorId} className={styles.error}>
            {errorText(name, error)}
          </p>
        )}
        {hint && (
          <p id={hintId} className={styles.hint}>
            {hint}
          </p>
        )}
      </>
    ),
  };
}

export function TextField({
  label,
  name,
  hint,
  error,
  ...props
}: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const field = useField(name, hint, error);
  return (
    <div className={styles.field}>
      <label htmlFor={field.input.id}>{label}</label>
      <input className={styles.input} {...props} {...field.input} />
      {field.below}
    </div>
  );
}

export function TextArea({
  label,
  name,
  hint,
  error,
  ...props
}: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const field = useField(name, hint, error);
  return (
    <div className={styles.field}>
      <label htmlFor={field.input.id}>{label}</label>
      <textarea className={styles.input} rows={4} {...props} {...field.input} />
      {field.below}
    </div>
  );
}

export function Checkbox({ label, name, error }: FieldProps) {
  const field = useField(name, undefined, error);
  return (
    <div className={styles.field}>
      <div className={styles.row}>
        <input type="checkbox" required {...field.input} />
        <label htmlFor={field.input.id}>{label}</label>
      </div>
      {field.below}
    </div>
  );
}

export function SubmitButton({
  children,
  pending,
  ready,
  danger,
}: {
  children: ReactNode;
  pending: boolean;
  /** False until scripts run. */
  ready: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="submit"
      className={danger ? styles.danger : styles.button}
      disabled={pending || !ready}
    >
      {children}
    </button>
  );
}
