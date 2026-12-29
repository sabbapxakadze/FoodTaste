'use client';

import { googleCompleteRequestSchema } from '@foodtaste/contracts';
import { useTranslations } from 'next-intl';
import { useSession } from '../../../entities/session';
import { api } from '../../../shared/api';
import { Link, useRouter } from '../../../shared/i18n';
import { useForm, useFragmentToken, useHydrated } from '../../../shared/lib';
import { FormAlert, NewProfileFields, Page, styles, SubmitButton } from '../../../shared/ui';

const FIELDS = ['username', 'displayName', 'confirmsAge'];

export function CompleteGooglePage() {
  const t = useTranslations('CompleteGoogle');
  const router = useRouter();
  const session = useSession();
  const ready = useHydrated();
  const { token, discard } = useFragmentToken('complete-google');
  const { formProps, errors, pending } = useForm({
    schema: googleCompleteRequestSchema,
    read: (data) => ({
      token,
      username: data.get('username'),
      displayName: data.get('displayName'),
      confirmsAge: data.get('confirmsAge') === 'on',
    }),
    send: async (input) => {
      await api.completeGoogle(input);
      discard();
      await session.reload();
      router.replace('/account');
    },
  });
  const again = (
    <Link className={styles.link} href="/login">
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
          <NewProfileFields errors={errors} />
          <SubmitButton pending={pending} ready={ready}>
            {t('submit')}
          </SubmitButton>
        </form>
      )}
    </Page>
  );
}
