'use client';

import { useTranslations } from 'next-intl';
import type { FormErrors } from '../lib';
import { Checkbox, TextField } from './fields';

/** What a new person picks, however they signed up. */
export function NewProfileFields({ errors }: { errors: FormErrors }) {
  const t = useTranslations('NewProfile');
  return (
    <>
      <TextField
        label={t('username')}
        name="username"
        hint={t('usernameHint')}
        // Not `username`: signing in uses the email, which password managers should not replace.
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={30}
        required
        error={errors.fields.username}
      />
      <TextField
        label={t('displayName')}
        name="displayName"
        autoComplete="name"
        maxLength={60}
        required
        error={errors.fields.displayName}
      />
      <Checkbox label={t('age')} name="confirmsAge" error={errors.fields.confirmsAge} />
    </>
  );
}
