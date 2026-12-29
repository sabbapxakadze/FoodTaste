'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm, useHydrated } from '../lib';
import { SubmitButton, TextField } from './fields';
import { FormAlert } from './FormAlert';
import { Page } from './Page';
import styles from './ui.module.css';

type EmailRequest = { email: string; locale: 'ka' | 'en' };

/**
 * Ask for an email, then say "check your email". Registration and password reset both work this
 * way, and answer the same whether or not the address has an account.
 */
export function EmailForm({
  title,
  submit,
  sent,
  schema,
  send,
  children,
}: {
  title: string;
  submit: string;
  sent: string;
  schema: Parameters<typeof useForm<EmailRequest>>[0]['schema'];
  send: (input: EmailRequest) => Promise<void>;
  children?: React.ReactNode;
}) {
  const t = useTranslations('CheckEmail');
  const locale = useLocale();
  const ready = useHydrated();
  const [sentTo, setSentTo] = useState<string>();
  const { formProps, errors, pending } = useForm({
    schema,
    read: (data) => ({ email: data.get('email'), locale }),
    send: async (input) => {
      await send(input);
      setSentTo(input.email);
    },
  });

  if (sentTo) {
    return (
      <Page title={t('title')} focusTitle>
        <p>{sent}</p>
        <p>
          <strong>{sentTo}</strong>
        </p>
        <p className={styles.hint}>{t('spam')}</p>
        {children}
      </Page>
    );
  }

  return (
    <Page title={title}>
      <form {...formProps} className={styles.stack}>
        <FormAlert errors={errors} fields={['email']} />
        <TextField
          label={t('email')}
          name="email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          required
          error={errors.fields.email}
        />
        <SubmitButton pending={pending} ready={ready}>
          {submit}
        </SubmitButton>
      </form>
      {children}
    </Page>
  );
}
