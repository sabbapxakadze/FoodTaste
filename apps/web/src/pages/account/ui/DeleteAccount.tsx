'use client';

import { deleteAccountRequestSchema, type MeResponse } from '@foodtaste/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { api } from '../../../shared/api';
import { useForm, useHydrated } from '../../../shared/lib';
import { FormAlert, PasswordField, styles, SubmitButton } from '../../../shared/ui';
import own from './Account.module.css';

interface Props {
  me: MeResponse;
  onDeleting: (deleting: boolean) => void;
}

/** Two steps: the first button only opens the confirmation. */
export function DeleteAccount({ me, onDeleting }: Props) {
  const t = useTranslations('DeleteAccount');
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (wasOpen.current && !open) opener.current?.focus();
    wasOpen.current = open;
  }, [open]);

  return (
    <section className={own.section}>
      <h2 className={styles.heading}>{t('title')}</h2>
      {open ? (
        <Confirmation me={me} onDeleting={onDeleting} onCancel={() => setOpen(false)} />
      ) : (
        <div className={styles.actions}>
          <button
            ref={opener}
            type="button"
            className={styles.dangerOutline}
            onClick={() => setOpen(true)}
          >
            {t('open')}
          </button>
        </div>
      )}
    </section>
  );
}

function Confirmation({ me, onDeleting, onCancel }: Props & { onCancel: () => void }) {
  const t = useTranslations('DeleteAccount');
  const locale = useLocale();
  const ready = useHydrated();
  const warning = useRef<HTMLParagraphElement>(null);
  const { formProps, errors, pending } = useForm({
    schema: deleteAccountRequestSchema,
    read: (data) => (me.hasPassword ? { password: data.get('password') } : {}),
    send: async (input) => {
      onDeleting(true);
      try {
        await api.deleteAccount(input);
      } catch (error) {
        onDeleting(false);
        throw error;
      }
    },
    explain: (error) =>
      error.code === 'invalid_credentials' ? { fields: { password: 'wrong' } } : undefined,
  });
  // Without a password the API asks for a fresh Google sign-in instead.
  const needsGoogle = errors.fields.session === 'sign_in_again';

  useEffect(() => warning.current?.focus(), []);

  return (
    <form {...formProps} className={own.confirm}>
      <p ref={warning} tabIndex={-1}>
        {t('warning')}
      </p>
      {needsGoogle ? (
        <div className={styles.alert} role="alert" tabIndex={-1}>
          <p>{t('signInAgain')}</p>
          <a className={styles.link} href={api.googleStartUrl(locale as 'ka' | 'en')}>
            {t('google')}
          </a>
        </div>
      ) : (
        <FormAlert errors={errors} fields={['password']} />
      )}
      {me.hasPassword && (
        <>
          <input type="email" autoComplete="username" value={me.email} readOnly hidden />
          <PasswordField label={t('password')} name="password" error={errors.fields.password} />
        </>
      )}
      <div className={styles.actions}>
        <SubmitButton pending={pending} ready={ready} danger>
          {t('confirm')}
        </SubmitButton>
        <button type="button" className={styles.secondary} disabled={pending} onClick={onCancel}>
          {t('cancel')}
        </button>
      </div>
    </form>
  );
}
