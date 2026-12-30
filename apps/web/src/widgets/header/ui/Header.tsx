'use client';

import { useTranslations } from 'next-intl';
import { useSession } from '../../../entities/session';
import { LanguageSwitcher } from '../../../features/switch-language';
import { Link } from '../../../shared/i18n';
import styles from './Header.module.css';

export function Header() {
  const t = useTranslations('Header');
  const session = useSession();
  const { status } = session;

  return (
    <header className={styles.header}>
      <Link className={styles.brand} href="/">
        FoodTaste
      </Link>
      <Link className={styles.rate} href="/search">
        {t('rate')}
      </Link>
      <div className={styles.side}>
        <nav className={styles.nav} aria-label={t('menu')}>
          <Link className={styles.link} href="/search">
            {t('search')}
          </Link>
          <Link className={styles.link} href="/nearby">
            {t('nearby')}
          </Link>
          <Link className={styles.link} href="/places/new">
            {t('addPlace')}
          </Link>
        </nav>
        <LanguageSwitcher />
        {session.status === 'signed-in' && (
          <Link className={styles.link} href={`/u/${session.me.username}`}>
            {t('diary')}
          </Link>
        )}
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
