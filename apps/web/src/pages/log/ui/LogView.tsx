'use client';

import type { Log } from '@foodtaste/contracts';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { useSession } from '../../../entities/session';
import { api, ApiError, type ApiErrorCode } from '../../../shared/api';
import { Link, useRouter } from '../../../shared/i18n';
import { Page, styles, useErrorText } from '../../../shared/ui';
import { LogEntry } from '../../../widgets/log-feed';
import own from './LogView.module.css';

/** `shown` is the public log from the server, if there is one. */
export function LogView({ id, shown }: { id: string; shown?: Log }) {
  const t = useTranslations('LogPage');
  const errorText = useErrorText();
  const session = useSession();
  const [own, setOwn] = useState<Log>();
  const [failed, setFailed] = useState<ApiErrorCode>();
  const log = shown ?? own;
  const signedIn = session.status === 'signed-in';

  useEffect(() => {
    if (shown || !signedIn) return;
    api.getMyLog(id).then(setOwn, (error: unknown) => {
      setFailed(error instanceof ApiError ? error.code : 'internal_error');
    });
  }, [id, shown, signedIn]);

  if (!log) {
    const waiting = session.status === 'loading' || (signedIn && !failed);
    return (
      <Page title={t('title')}>
        {waiting ? (
          <p role="status">{t('loading')}</p>
        ) : (
          <p role="alert">
            {failed && failed !== 'not_found' ? errorText(failed) : t('notFound')}
          </p>
        )}
        {session.status === 'signed-out' && (
          <Link className={styles.link} href={`/login?next=${encodeURIComponent(`/logs/${id}`)}`}>
            {t('signIn')}
          </Link>
        )}
      </Page>
    );
  }

  const mine = session.status === 'signed-in' && session.me.username === log.author.username;

  return (
    <main>
      <LogEntry log={log} page>
        {mine && <OwnerActions id={log.id} username={log.author.username} />}
      </LogEntry>
    </main>
  );
}

/** Deleting takes two steps: the first button only opens the confirmation. */
function OwnerActions({ id, username }: { id: string; username: string }) {
  const t = useTranslations('LogPage');
  const errorText = useErrorText();
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState<ApiErrorCode>();
  const warning = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (confirming) warning.current?.focus();
  }, [confirming]);

  async function remove() {
    setPending(true);
    setFailed(undefined);
    try {
      await api.deleteLog(id);
      router.replace(`/u/${username}`);
      router.refresh();
    } catch (error) {
      setFailed(error instanceof ApiError ? error.code : 'internal_error');
      setPending(false);
    }
  }

  return (
    <section className={own.actions}>
      <Link className={styles.secondary} href={`/logs/${id}/edit`}>
        {t('edit')}
      </Link>
      {confirming ? (
        <div className={own.confirm}>
          <p ref={warning} tabIndex={-1}>
            {t('warning')}
          </p>
          {failed && (
            <p className={styles.alert} role="alert">
              {errorText(failed)}
            </p>
          )}
          <button type="button" className={styles.danger} disabled={pending} onClick={() => void remove()}>
            {t('confirm')}
          </button>
          <button
            type="button"
            className={styles.secondary}
            disabled={pending}
            onClick={() => setConfirming(false)}
          >
            {t('cancel')}
          </button>
        </div>
      ) : (
        <button type="button" className={styles.secondary} onClick={() => setConfirming(true)}>
          {t('delete')}
        </button>
      )}
    </section>
  );
}
