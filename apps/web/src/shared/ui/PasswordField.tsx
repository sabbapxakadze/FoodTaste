'use client';

import { PASSWORD_MAX, PASSWORD_MIN, passwordRules } from '@foodtaste/contracts';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { useFieldErrorText } from './errorText';
import { Icon } from './Icon';
import styles from './ui.module.css';

const rules = Object.entries(passwordRules) as [keyof typeof passwordRules, RegExp][];

/**
 * A password input with a show button. With `newPassword` it also lists what is still missing.
 * No `maxLength`: a pasted password must never be cut short without saying so.
 */
export function PasswordField({
  label,
  name,
  error,
  newPassword,
}: {
  label: string;
  name: string;
  error?: string;
  newPassword?: boolean;
}) {
  const t = useTranslations('Password');
  const errorText = useFieldErrorText();
  const id = useId();
  const [value, setValue] = useState('');
  const [shown, setShown] = useState(false);
  const describedBy = [error && `${id}-error`, newPassword && `${id}-rules`].filter(Boolean);

  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.inputWrap}>
        <input
          id={id}
          name={name}
          className={styles.input}
          type={shown ? 'text' : 'password'}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          autoComplete={newPassword ? 'new-password' : 'current-password'}
          autoCapitalize="none"
          spellCheck={false}
          required
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy.join(' ') || undefined}
        />
        <button
          type="button"
          className={styles.inputAction}
          aria-controls={id}
          aria-pressed={shown}
          aria-label={t('showLabel')}
          title={t(shown ? 'hide' : 'show')}
          // A press on the button must not take the caret out of the field.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setShown(!shown)}
        >
          <Icon name={shown ? 'eyeOff' : 'eye'} />
        </button>
      </div>
      {error && (
        <p id={`${id}-error`} className={styles.error}>
          {errorText(name, error)}
        </p>
      )}
      {newPassword && (
        <ul id={`${id}-rules`} className={styles.rules}>
          {rules.map(([rule, pattern]) => {
            const met = pattern.test(value);
            return (
              <li key={rule} className={met ? styles.met : styles.missing}>
                <Icon name={met ? 'check' : 'dot'} />
                <span>
                  {t(`rules.${rule}`, { min: PASSWORD_MIN, max: PASSWORD_MAX })}
                  <span className={styles.srOnly}> {t(met ? 'met' : 'missing')}</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
