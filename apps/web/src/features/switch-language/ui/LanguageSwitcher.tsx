'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { routing } from '../../../shared/config';
import { Link, usePathname } from '../../../shared/i18n';
import styles from './LanguageSwitcher.module.css';

// Each language is written in itself, so it is not translated.
const names = { ka: 'ქართული', en: 'English' } as const;
// Phones show the short form; each is the start of the full name, which is what is read out.
const short = { ka: 'ქა', en: 'EN' } as const;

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
          <span className={styles.short} aria-hidden="true">
            {short[locale]}
          </span>
          <span className={styles.full}>{names[locale]}</span>
        </Link>
      ))}
    </nav>
  );
}
