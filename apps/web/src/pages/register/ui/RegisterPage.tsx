'use client';

import { registerRequestSchema } from '@foodtaste/contracts';
import { useTranslations } from 'next-intl';
import { api } from '../../../shared/api';
import { Link } from '../../../shared/i18n';
import { EmailForm, styles } from '../../../shared/ui';

export function RegisterPage() {
  const t = useTranslations('Register');
  return (
    <EmailForm
      tab="register"
      title={t('title')}
      submit={t('submit')}
      sent={t('sent')}
      schema={registerRequestSchema}
      send={api.register}
    >
      <Link className={styles.link} href="/login">
        {t('haveAccount')}
      </Link>
    </EmailForm>
  );
}
