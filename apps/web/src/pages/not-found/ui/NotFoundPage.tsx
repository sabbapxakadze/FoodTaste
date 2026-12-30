'use client';

import { useTranslations } from 'next-intl';
import { Link } from '../../../shared/i18n';
import { Icon, Page, styles } from '../../../shared/ui';
import own from './NotFoundPage.module.css';

export function NotFoundPage() {
  const t = useTranslations('NotFound');
  const tHeader = useTranslations('Header');
  return (
    <Page title={t('title')} lead={t('text')}>
      <Icon name="plate" className={own.art} />
      <div className={styles.actions}>
        <Link className={styles.button} href="/">
          {t('home')}
        </Link>
        <Link className={styles.secondary} href="/search">
          {tHeader('search')}
        </Link>
      </div>
    </Page>
  );
}
