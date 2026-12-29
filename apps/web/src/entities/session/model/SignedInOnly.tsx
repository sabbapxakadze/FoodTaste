'use client';

import { useTranslations } from 'next-intl';
import { useEffect, type ReactNode } from 'react';
import { useRouter } from '../../../shared/i18n';
import { styles } from '../../../shared/ui';
import { useSession } from './SessionProvider';

/**
 * Shows its content to a signed-in person and sends everyone else to sign in, then back to `next`.
 * A convenience only: the API itself refuses a request without a sign-in.
 */
export function SignedInOnly({ next, children }: { next: string; children: ReactNode }) {
  const t = useTranslations('Account');
  const router = useRouter();
  const { status, reload } = useSession();

  useEffect(() => {
    if (status === 'signed-out') router.replace(`/login?next=${encodeURIComponent(next)}`);
  }, [status, next, router]);

  if (status === 'signed-in') return children;
  if (status === 'error') {
    return (
      <>
        <p className={styles.alert} role="alert">
          {t('loadFailed')}
        </p>
        <button type="button" className={styles.secondary} onClick={() => void reload()}>
          {t('retry')}
        </button>
      </>
    );
  }
  return <p role="status">{t('loading')}</p>;
}
