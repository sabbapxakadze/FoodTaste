'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';
import { Link } from '../../../shared/i18n';
import { Name, styles } from '../../../shared/ui';
import type { Similar } from '../model/similar';

/** Sits inside the form: its button sends the form again, marked as "not one of these". */
export function SimilarList({
  entries,
  href,
  onConfirm,
}: {
  entries: Similar[];
  href: (slug: string) => string;
  onConfirm: () => void;
}) {
  const t = useTranslations('Similar');
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => box.current?.focus(), [entries]);

  return (
    <div ref={box} className={styles.section} tabIndex={-1} role="group" aria-label={t('title')}>
      <h2 className={styles.heading}>{t('title')}</h2>
      <p className={styles.hint}>{t('help')}</p>
      <ul className={styles.list}>
        {entries.map((entry) => (
          <li key={entry.slug}>
            <Link className={styles.link} href={href(entry.slug)}>
              <Name of={entry} />
            </Link>
          </li>
        ))}
      </ul>
      <button type="submit" className={styles.button} onClick={onConfirm}>
        {t('different')}
      </button>
    </div>
  );
}
