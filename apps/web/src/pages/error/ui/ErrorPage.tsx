'use client';

import { useTranslations } from 'next-intl';
import { Icon, Page, styles } from '../../../shared/ui';
import own from './ErrorPage.module.css';

/** Shown when a page could not be built, for example because the API did not answer. */
export function ErrorPage() {
  const t = useTranslations('ErrorPage');
  return (
    <Page title={t('title')} lead={t('text')}>
      <Icon name="unplugged" className={own.art} />
      <div className={styles.actions}>
        <button type="button" className={styles.button} onClick={() => window.location.reload()}>
          {t('retry')}
        </button>
      </div>
    </Page>
  );
}
