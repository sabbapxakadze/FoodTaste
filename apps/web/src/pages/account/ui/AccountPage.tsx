'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { useSession } from '../../../entities/session';
import { api } from '../../../shared/api';
import { useRouter } from '../../../shared/i18n';
import { Page, styles, useErrorText } from '../../../shared/ui';
import { ChangePassword } from './ChangePassword';
import { DeleteAccount } from './DeleteAccount';
import { ProfileForm } from './ProfileForm';

export function AccountPage() {
  const t = useTranslations('Account');
  const errorText = useErrorText();
  const router = useRouter();
  const session = useSession();
  // Where to go once nobody is signed in: the one place that leaves this page.
  const leaveTo = useRef('/login');
  const [signOut, setSignOut] = useState<'idle' | 'pending' | 'failed'>('idle');

  useEffect(() => {
    if (session.status === 'signed-out') router.replace(leaveTo.current);
  }, [session.status, router]);

  async function handleSignOut() {
    setSignOut('pending');
    try {
      await api.logout();
      // Also when there was no access token to end.
      await session.reload();
    } catch {
      setSignOut('failed');
    }
  }

  if (session.status === 'error') {
    return (
      <Page title={t('title')}>
        <p className={styles.alert} role="alert">
          {t('loadFailed')}
        </p>
        <button type="button" className={styles.secondary} onClick={() => void session.reload()}>
          {t('retry')}
        </button>
      </Page>
    );
  }

  if (session.status !== 'signed-in') {
    return (
      <Page title={t('title')}>
        <p role="status">{t('loading')}</p>
      </Page>
    );
  }

  const { me } = session;
  return (
    <Page title={t('title')}>
      <p className={styles.hint}>
        @{me.username} · {me.email}
      </p>
      <button
        type="button"
        className={styles.secondary}
        disabled={signOut === 'pending'}
        onClick={() => void handleSignOut()}
      >
        {t('signOut')}
      </button>
      {signOut === 'failed' && (
        <p className={styles.alert} role="alert">
          {errorText('internal_error')}
        </p>
      )}
      <ProfileForm me={me} />
      <ChangePassword me={me} />
      <DeleteAccount me={me} onDeleting={(deleting) => (leaveTo.current = deleting ? '/login?deleted=1' : '/login')} />
    </Page>
  );
}
