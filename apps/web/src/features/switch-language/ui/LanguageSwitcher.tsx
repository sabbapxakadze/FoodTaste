'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { routing } from '../../../shared/config';
import { Link, usePathname } from '../../../shared/i18n';
import styles from './LanguageSwitcher.module.css';

// Each language is written in itself, so it is not translated.
const names = { ka: 'ქართული', en: 'English' } as const;

export function LanguageSwitcher() {
  const t = useTranslations('LanguageSwitcher');
  const current = useLocale();
  // A search or a filter stays when the language changes.
  const query = Object.fromEntries(useSearchParams() ?? []);
  const pathname = usePathname();

  return (
    <nav className={styles.switcher} aria-label={t('label')}>
      {routing.locales.map((locale) => (
        <Link
          key={locale}
          className={styles.link}
          href={{ pathname, query }}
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
