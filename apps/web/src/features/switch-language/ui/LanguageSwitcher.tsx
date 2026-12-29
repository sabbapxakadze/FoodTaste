'use client';

import { useLocale, useTranslations } from 'next-intl';
import { routing } from '../../../shared/config';
import { Link, usePathname } from '../../../shared/i18n';
import styles from './LanguageSwitcher.module.css';

// Each language is written in itself, so it is not translated.
const names = { ka: 'ქართული', en: 'English' } as const;

export function LanguageSwitcher() {
  const t = useTranslations('LanguageSwitcher');
  const current = useLocale();
  const pathname = usePathname();

  return (
    <nav className={styles.switcher} aria-label={t('label')}>
      {routing.locales.map((locale) => (
        <Link
          key={locale}
          className={styles.link}
          href={pathname}
          locale={locale}
          lang={locale}
          aria-current={locale === current ? 'true' : undefined}
        >
          {names[locale]}
        </Link>
      ))}
    </nav>
  );
}
