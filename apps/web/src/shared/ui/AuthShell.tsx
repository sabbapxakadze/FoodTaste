'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, type ReactNode } from 'react';
import { Link } from '../i18n';
import own from './AuthShell.module.css';
import styles from './ui.module.css';

const SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/**
 * The layout of the signing-in screens: the form on one side, what FoodTaste is on the other.
 * `tab` adds the switch between signing in and signing up.
 */
export function AuthShell({
  title,
  lead,
  tab,
  focusTitle,
  children,
}: {
  title: string;
  lead?: ReactNode;
  tab?: 'login' | 'register';
  focusTitle?: boolean;
  children?: ReactNode;
}) {
  const t = useTranslations('Auth');
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (focusTitle) heading.current?.focus();
  }, [focusTitle, title]);

  return (
    <main className={own.shell}>
      <div className={own.form}>
        {tab && (
          <nav className={own.tabs} aria-label={t('tabs')}>
            {(['login', 'register'] as const).map((value) => (
              <Link
                key={value}
                className={own.tab}
                href={`/${value}`}
                aria-current={value === tab ? 'page' : undefined}
              >
                {t(value)}
              </Link>
            ))}
          </nav>
        )}
        <h1 ref={heading} className={styles.title} tabIndex={-1}>
          {title}
        </h1>
        {lead && <p className={styles.lead}>{lead}</p>}
        {children}
      </div>
      <aside className={own.story}>
        <p className={own.headline}>{t('headline')}</p>
        <div className={own.points}>
          <ol className={own.scale} aria-hidden="true">
            {SCORES.map((score) => (
              <li key={score}>{score}</li>
            ))}
          </ol>
          <p>{t('rate')}</p>
          <p>{t('money')}</p>
          <p>{t('visitors')}</p>
        </div>
      </aside>
    </main>
  );
}
