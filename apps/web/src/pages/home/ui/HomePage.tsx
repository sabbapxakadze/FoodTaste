'use client';

import type { HealthResponse } from '@foodtaste/contracts';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { api } from '../../../shared/api';
import styles from './HomePage.module.css';

export function HomePage() {
  const t = useTranslations('HomePage');
  const [health, setHealth] = useState<HealthResponse | 'unreachable'>();

  useEffect(() => {
    api.getHealth().then(setHealth, () => setHealth('unreachable'));
  }, []);

  return (
    <main className={styles.page}>
      <h1 className={styles.title}>FoodTaste</h1>
      <p className={styles.tagline}>{t('tagline')}</p>
      <p className={styles.status} role="status">
        {health === undefined && t('checking')}
        {health === 'unreachable' && t('apiUnreachable')}
        {typeof health === 'object' && t(health.database === 'up' ? 'databaseUp' : 'databaseDown')}
      </p>
    </main>
  );
}
