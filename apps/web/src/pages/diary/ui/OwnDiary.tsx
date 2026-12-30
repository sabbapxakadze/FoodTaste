'use client';

import type { LogList } from '@foodtaste/contracts';
import { useTranslations } from 'next-intl';
import { useEffect, useState, type ReactNode } from 'react';
import { useSession } from '../../../entities/session';
import { api, ApiError, type ApiErrorCode } from '../../../shared/api';
import { styles, useErrorText } from '../../../shared/ui';
import { LogFeed } from '../../../widgets/log-feed';

/**
 * The owner gets their own list, with hidden logs, which only the browser can ask for.
 * Everyone else gets the public list, or a notice if there is none.
 */
export function OwnDiary({ username, children }: { username: string; children?: ReactNode }) {
  const t = useTranslations('Diary');
  const session = useSession();
  const mine = session.status === 'signed-in' && session.me.username === username;

  return mine ? <Mine username={username} /> : (children ?? <p className={styles.empty}>{t('private')}</p>);
}

function Mine({ username }: { username: string }) {
  const t = useTranslations('Diary');
  const errorText = useErrorText();
  const [logs, setLogs] = useState<LogList>();
  const [failed, setFailed] = useState<ApiErrorCode>();

  useEffect(() => {
    api.getMyLogs().then(setLogs, (error: unknown) => {
      setFailed(error instanceof ApiError ? error.code : 'internal_error');
    });
  }, []);

  if (failed) {
    return (
      <p className={styles.alert} role="alert">
        {errorText(failed)}
      </p>
    );
  }
  if (!logs) return <p role="status">{t('loading')}</p>;
  return (
    <LogFeed first={logs} source={{ type: 'mine' }} path={`/u/${username}`} empty={t('empty')} />
  );
}
