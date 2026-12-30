'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';
import { Link } from '../../../shared/i18n';
import { Icon, Name, styles } from '../../../shared/ui';
import type { Similar } from '../model/similar';
import own from './SimilarList.module.css';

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
    <div ref={box} className={own.box} tabIndex={-1} role="group" aria-label={t('title')}>
      <h2 className={own.title}>{t('title')}</h2>
      <p className={styles.hint}>{t('help')}</p>
      <ul className={own.list}>
        {entries.map((entry) => (
          <li key={entry.slug}>
            <Link className={own.entry} href={href(entry.slug)}>
              <span>
                <Name of={entry} />
              </span>
              <Icon name="arrow" />
            </Link>
          </li>
        ))}
      </ul>
      <button type="submit" className={styles.secondary} onClick={onConfirm}>
        {t('different')}
      </button>
    </div>
  );
}
