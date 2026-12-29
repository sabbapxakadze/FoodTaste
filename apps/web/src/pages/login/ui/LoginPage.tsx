'use client';

import { loginRequestSchema } from '@foodtaste/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useSession } from '../../../entities/session';
import { api } from '../../../shared/api';
import { Link, useRouter } from '../../../shared/i18n';
import { safeNext, useForm, useHydrated } from '../../../shared/lib';
import { FormAlert, Page, PasswordField, styles, SubmitButton, TextField } from '../../../shared/ui';

export function LoginPage() {
  const t = useTranslations('Login');
  const locale = useLocale();
  const router = useRouter();
  const params = useSearchParams();
  const session = useSession();
  const ready = useHydrated();
  const [google, setGoogle] = useState(false);

  useEffect(() => {
    // Without an answer the button just stays away; email sign-in still works.
    api.getProviders().then(
      (providers) => setGoogle(providers.google),
      () => {},
    );
  }, []);

  const next = safeNext(params?.get('next')) ?? '/account';

  useEffect(() => {
    if (session.status === 'signed-in') router.replace(next);
  }, [session.status, next, router]);

  const { formProps, errors, pending } = useForm({
    schema: loginRequestSchema,
    read: (data) => ({
      email: data.get('email'),
      password: data.get('password'),
      client: 'web',
    }),
    send: async ({ email, password }) => {
      await api.login({ email, password });
      await session.reload();
    },
  });

  return (
    <Page title={t('title')}>
      {params?.has('registered') && (
        <p className={styles.notice} role="status">
          {t('registered')}
        </p>
      )}
      {params?.has('reset') && (
        <p className={styles.notice} role="status">
          {t('passwordReset')}
        </p>
      )}
      {params?.has('deleted') && (
        <p className={styles.notice} role="status">
          {t('accountDeleted')}
        </p>
      )}
      {params?.get('error') === 'google' && (
        <p className={styles.alert} role="alert">
          {t('googleFailed')}
        </p>
      )}

      {params?.get('error') === 'google_email' && (
        <p className={styles.alert} role="alert">
          {t('googleEmail')}
        </p>
      )}

      <form {...formProps} className={styles.stack}>
        <FormAlert errors={errors} fields={['email', 'password']} />
        <TextField
          label={t('email')}
          name="email"
          type="email"
          autoComplete="username"
          autoCapitalize="none"
          required
          error={errors.fields.email}
        />
        <PasswordField label={t('password')} name="password" error={errors.fields.password} />
        <SubmitButton pending={pending} ready={ready}>
          {t('submit')}
        </SubmitButton>
      </form>

      {google && (
        // A plain link on purpose: the whole page goes to Google.
        <a className={styles.secondary} href={api.googleStartUrl(locale as 'ka' | 'en')}>
          {t('google')}
        </a>
      )}

      <Link className={styles.link} href="/forgot-password">
        {t('forgot')}
      </Link>
      <Link className={styles.link} href="/register">
        {t('register')}
      </Link>
    </Page>
  );
}
