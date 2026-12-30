'use client';

import { useTranslations } from 'next-intl';
import { useSession } from '../../../entities/session';
import { LanguageSwitcher } from '../../../features/switch-language';
import { ThemeSwitcher } from '../../../features/switch-theme';
import type { Theme } from '../../../shared/config';
import { Link, usePathname } from '../../../shared/i18n';
import styles from './Header.module.css';

const icons = {
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM20 20l-4-4',
  nearby: 'M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11ZM12 8a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z',
  rate: 'M12 5v14M5 12h14',
  add: 'M4 21V9l8-5 8 5v12M9 21v-6h6v6',
  diary: 'M6 4h12v16H6zM9 8h6M9 12h6',
  signIn: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4 21c1.5-4 4.5-6 8-6s6.5 2 8 6',
};

function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
      <path d={icons[name]} />
    </svg>
  );
}

/** One menu: a row at the top on wide screens, a bar under the thumb on phones. */
export function Header({ theme }: { theme: Theme }) {
  const t = useTranslations('Header');
  const session = useSession();
  const pathname = usePathname();
  const current = (href: string) => (pathname === href ? ('page' as const) : undefined);

  // `short` is what fits under an icon on a phone.
  const item = (
    href: string,
    name: keyof typeof icons,
    label: string,
    short?: string,
    extra = '',
  ) => (
    <Link
      className={`${styles.item} ${extra}`}
      href={href}
      aria-current={current(href)}
      aria-label={label}
    >
      <Icon name={name} />
      {short && (
        <span className={styles.short} aria-hidden="true">
          {short}
        </span>
      )}
      <span className={short ? styles.long : undefined}>{label}</span>
    </Link>
  );

  return (
    <header className={styles.header}>
      <Link className={styles.brand} href="/">
        Food<span>Taste</span>
      </Link>
      <nav className={styles.nav} aria-label={t('menu')}>
        {item('/search', 'search', t('search'))}
        {item('/nearby', 'nearby', t('nearby'))}
        {item('/search', 'rate', t('rate'), t('rateShort'), styles.rate)}
        {item('/places/new', 'add', t('addPlace'), t('addShort'))}
        {session.status === 'signed-in' && item(`/u/${session.me.username}`, 'diary', t('diary'))}
        {session.status === 'signed-out' && item('/login', 'signIn', t('signIn'))}
      </nav>
      <div className={styles.tools}>
        <LanguageSwitcher />
        <ThemeSwitcher initial={theme} />
        {session.status === 'signed-in' && (
          <Link className={styles.account} href="/account" aria-current={current('/account')}>
            {t('account')}
          </Link>
        )}
      </div>
    </header>
  );
}
