'use client';

import { useTranslations } from 'next-intl';
import { useSession } from '../../../entities/session';
import { LanguageSwitcher } from '../../../features/switch-language';
import { Link } from '../../../shared/i18n';
import styles from './Header.module.css';

export function Header() {
  const t = useTranslations('Header');
  const { status } = useSession();

  return (
    <header className={styles.header}>
      <Link className={styles.brand} href="/">
        FoodTaste
      </Link>
      <div className={styles.side}>
        <LanguageSwitcher />
        {status === 'signed-in' && (
          <Link className={styles.link} href="/account">
            {t('account')}
          </Link>
        )}
        {status === 'signed-out' && (
          <Link className={styles.link} href="/login">
            {t('signIn')}
          </Link>
        )}
      </div>
    </header>
  );
}
