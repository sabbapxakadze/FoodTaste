'use client';

import { changePasswordRequestSchema, type MeResponse } from '@foodtaste/contracts';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { api } from '../../../shared/api';
import { Link } from '../../../shared/i18n';
import { useForm, useHydrated } from '../../../shared/lib';
import { FormAlert, PasswordField, styles, SubmitButton } from '../../../shared/ui';

const FIELDS = ['currentPassword', 'newPassword'];

export function ChangePassword({ me }: { me: MeResponse }) {
  const t = useTranslations('ChangePassword');
  const ready = useHydrated();
  const [done, setDone] = useState(false);
  // A new key empties the fields after a change.
  const [round, setRound] = useState(0);
  const { formProps, errors, pending } = useForm({
    schema: changePasswordRequestSchema,
    read: (data) => ({
      currentPassword: data.get('currentPassword'),
      newPassword: data.get('newPassword'),
    }),
    send: async (input) => {
      setDone(false);
      await api.changePassword(input);
      setRound((value) => value + 1);
      setDone(true);
    },
    explain: (error) =>
      error.code === 'invalid_credentials'
        ? { fields: { currentPassword: 'wrong' } }
        : undefined,
  });

  return (
    <section className={styles.section}>
      <h2 className={styles.heading}>{t('title')}</h2>
      {me.hasPassword ? (
        <form {...formProps} className={styles.stack} onChange={() => setDone(false)}>
          <FormAlert errors={errors} fields={FIELDS} />
          {/* Tells password managers which account the new password is for. */}
          <input type="email" autoComplete="username" value={me.email} readOnly hidden />
          <PasswordField
            key={`current-${round}`}
            label={t('current')}
            name="currentPassword"
            error={errors.fields.currentPassword}
          />
          <PasswordField
            key={`new-${round}`}
            label={t('new')}
            name="newPassword"
            error={errors.fields.newPassword}
            newPassword
          />
          <SubmitButton pending={pending} ready={ready}>
            {t('submit')}
          </SubmitButton>
          <p className={done ? styles.notice : undefined} role="status">
            {done && t('done')}
          </p>
        </form>
      ) : (
        <>
          <p>{t('googleOnly')}</p>
          <Link className={styles.link} href="/forgot-password">
            {t('setPassword')}
          </Link>
        </>
      )}
    </section>
  );
}
