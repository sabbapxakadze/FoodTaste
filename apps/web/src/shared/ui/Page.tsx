'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import styles from './ui.module.css';

/**
 * `focusTitle` is for screens that replace a form, so that they are read out.
 * `wide` is for screens with grids and pictures; forms stay in the narrow column.
 */
export function Page({
  title,
  lead,
  children,
  focusTitle,
  wide,
}: {
  title: string;
  lead?: ReactNode;
  children?: ReactNode;
  focusTitle?: boolean;
  wide?: boolean;
}) {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (focusTitle) heading.current?.focus();
  }, [focusTitle, title]);

  return (
    <main className={wide ? styles.wide : styles.page}>
      <h1 ref={heading} className={styles.title} tabIndex={-1}>
        {title}
      </h1>
      {lead && <p className={styles.lead}>{lead}</p>}
      {children}
    </main>
  );
}
