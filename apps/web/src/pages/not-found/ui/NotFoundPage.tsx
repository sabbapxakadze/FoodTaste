'use client';

import { useTranslations } from 'next-intl';
import { Link } from '../../../shared/i18n';
import { Page, styles } from '../../../shared/ui';

export function NotFoundPage() {
  const t = useTranslations('NotFound');
  return (
    <Page title={t('title')}>
      <Link className={styles.link} href="/">
        {t('home')}
      </Link>
    </Page>
  );
}
