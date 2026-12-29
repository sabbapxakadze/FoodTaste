'use client';

import { completeRegistrationRequestSchema } from '@foodtaste/contracts';
import { useTranslations } from 'next-intl';
import { api } from '../../../shared/api';
import { Link, useRouter } from '../../../shared/i18n';
import { useForm, useFragmentToken, useHydrated } from '../../../shared/lib';
import { FormAlert, NewProfileFields, Page, PasswordField, styles, SubmitButton } from '../../../shared/ui';

const FIELDS = ['password', 'username', 'displayName', 'confirmsAge'];

export function CompleteRegistrationPage() {
  const t = useTranslations('CompleteRegistration');
  const router = useRouter();
  const ready = useHydrated();
  const { token, discard } = useFragmentToken('complete-registration');
  const { formProps, errors, pending } = useForm({
    schema: completeRegistrationRequestSchema,
    read: (data) => ({
      token,
      password: data.get('password'),
      username: data.get('username'),
      displayName: data.get('displayName'),
      confirmsAge: data.get('confirmsAge') === 'on',
    }),
    send: async (input) => {
      await api.completeRegistration(input);
      discard();
      router.replace('/login?registered=1');
    },
  });
  const again = (
    <Link className={styles.link} href="/register">
      {t('startAgain')}
    </Link>
  );

  return (
    <Page title={t('title')}>
      {token === null && (
        <>
          <p>{t('noToken')}</p>
          {again}
        </>
      )}
      {token && (
        <form {...formProps} className={styles.stack}>
          <FormAlert errors={errors} fields={FIELDS}>
            {errors.fields.token && again}
          </FormAlert>
          <PasswordField
            label={t('password')}
            name="password"
            error={errors.fields.password}
            newPassword
          />
          <NewProfileFields errors={errors} />
          <SubmitButton pending={pending} ready={ready}>
            {t('submit')}
          </SubmitButton>
        </form>
      )}
    </Page>
  );
}
