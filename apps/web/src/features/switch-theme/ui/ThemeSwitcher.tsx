'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { THEME_COOKIE, themes, type Theme } from '../../../shared/config';
import styles from './ThemeSwitcher.module.css';

const paths: Record<Theme, string> = {
  light:
    'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  dark: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z',
  system: 'M4 5h16v11H4zM9 20h6M12 16v4',
};

/** One button that steps through light, dark and the system's own. Kept in a cookie. */
export function ThemeSwitcher({ initial }: { initial: Theme }) {
  const t = useTranslations('ThemeSwitcher');
  const [theme, setTheme] = useState(initial);

  function next() {
    const value = themes[(themes.indexOf(theme) + 1) % themes.length]!;
    const apply = () => {
      if (value === 'system') delete document.documentElement.dataset.theme;
      else document.documentElement.dataset.theme = value;
    };
    // The colours cross-fade where the browser can.
    if (document.startViewTransition) document.startViewTransition(apply);
    else apply();
    document.cookie = `${THEME_COOKIE}=${value}; path=/; max-age=31536000; samesite=lax`;
    setTheme(value);
  }

  const label = t('label', { theme: t(theme) });
  return (
    <button type="button" className={styles.button} onClick={next} aria-label={label} title={label}>
      <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
        <path d={paths[theme]} />
      </svg>
    </button>
  );
}
