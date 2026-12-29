'use client';

import { useTranslations } from 'next-intl';
import { Page, styles } from '../../../shared/ui';

/** Shown when a page could not be built, for example because the API did not answer. */
export function ErrorPage() {
  const t = useTranslations('ErrorPage');
  return (
    <Page title={t('title')}>
      <p>{t('text')}</p>
      <button type="button" className={styles.button} onClick={() => window.location.reload()}>
        {t('retry')}
      </button>
    </Page>
  );
}
