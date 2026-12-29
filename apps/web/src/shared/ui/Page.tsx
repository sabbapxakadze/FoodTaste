'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import styles from './ui.module.css';

/** `focusTitle` is for screens that replace a form, so that they are read out. */
export function Page({
  title,
  children,
  focusTitle,
}: {
  title: string;
  children?: ReactNode;
  focusTitle?: boolean;
}) {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (focusTitle) heading.current?.focus();
  }, [focusTitle, title]);

  return (
    <main className={styles.page}>
      <h1 ref={heading} className={styles.title} tabIndex={-1}>
        {title}
      </h1>
      {children}
    </main>
  );
}
