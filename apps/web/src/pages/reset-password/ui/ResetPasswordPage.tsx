'use client';

import { resetPasswordRequestSchema } from '@foodtaste/contracts';
import { useTranslations } from 'next-intl';
import { useSession } from '../../../entities/session';
import { api } from '../../../shared/api';
import { Link, useRouter } from '../../../shared/i18n';
import { useForm, useFragmentToken, useHydrated } from '../../../shared/lib';
import { FormAlert, Page, PasswordField, styles, SubmitButton } from '../../../shared/ui';

export function ResetPasswordPage() {
  const t = useTranslations('ResetPassword');
  const router = useRouter();
  const session = useSession();
  const ready = useHydrated();
  const { token, discard } = useFragmentToken('reset-password');
  const { formProps, errors, pending } = useForm({
    schema: resetPasswordRequestSchema,
    read: (data) => ({ token, password: data.get('password') }),
    send: async (input) => {
      await api.resetPassword(input);
      discard();
      // The reset ends sessions; ask the server whether this browser's was one of them.
      await api.refresh().catch(() => {});
      await session.reload();
      router.replace('/login?reset=1');
    },
  });
  const again = (
    <Link className={styles.link} href="/forgot-password">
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
          <FormAlert errors={errors} fields={['password']}>
            {errors.fields.token && again}
          </FormAlert>
          <PasswordField
            label={t('password')}
            name="password"
            error={errors.fields.password}
            newPassword
          />
          <SubmitButton pending={pending} ready={ready}>
            {t('submit')}
          </SubmitButton>
        </form>
      )}
    </Page>
  );
}
