'use client';

import { forgotPasswordRequestSchema } from '@foodtaste/contracts';
import { useTranslations } from 'next-intl';
import { api } from '../../../shared/api';
import { Link } from '../../../shared/i18n';
import { EmailForm, styles } from '../../../shared/ui';

export function ForgotPasswordPage() {
  const t = useTranslations('ForgotPassword');
  return (
    <EmailForm
      title={t('title')}
      submit={t('submit')}
      sent={t('sent')}
      schema={forgotPasswordRequestSchema}
      send={api.forgotPassword}
    >
      <Link className={styles.link} href="/login">
        {t('back')}
      </Link>
    </EmailForm>
  );
}
