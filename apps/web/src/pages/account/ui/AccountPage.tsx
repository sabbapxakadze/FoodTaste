'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { useSession } from '../../../entities/session';
import { api } from '../../../shared/api';
import { Link, useRouter } from '../../../shared/i18n';
import { Icon, Page, styles, useErrorText } from '../../../shared/ui';
import own from './Account.module.css';
import { ChangePassword } from './ChangePassword';
import { DeleteAccount } from './DeleteAccount';
import { ProfileForm } from './ProfileForm';

export function AccountPage() {
  const t = useTranslations('Account');
  const tHeader = useTranslations('Header');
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
        <p className={styles.srOnly} role="status">
          {t('loading')}
        </p>
        <div className={styles.skeleton} aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      </Page>
    );
  }

  const { me } = session;
  return (
    <Page title={t('title')} wide>
      <div className={own.layout}>
        <div className={own.who}>
          <p className={own.initial} aria-hidden="true">
            {Array.from(me.displayName)[0]}
          </p>
          <div className={own.names}>
            <p className={own.name}>{me.displayName}</p>
            <p className={styles.hint}>@{me.username}</p>
            <p className={styles.hint}>{me.email}</p>
          </div>
          <div className={own.whoActions}>
            <Link className={styles.secondary} href={`/u/${me.username}`}>
              {tHeader('diary')}
              <Icon name="arrow" />
            </Link>
            <button
              type="button"
              className={own.signOut}
              disabled={signOut === 'pending'}
              aria-busy={signOut === 'pending' || undefined}
              onClick={() => void handleSignOut()}
            >
              {t('signOut')}
            </button>
          </div>
          {signOut === 'failed' && (
            <p className={styles.alert} role="alert">
              {errorText('internal_error')}
            </p>
          )}
        </div>
        <div className={own.sections}>
          <ProfileForm me={me} />
          <ChangePassword me={me} />
          <DeleteAccount
            me={me}
            onDeleting={(deleting) => (leaveTo.current = deleting ? '/login?deleted=1' : '/login')}
          />
        </div>
      </div>
    </Page>
  );
}
