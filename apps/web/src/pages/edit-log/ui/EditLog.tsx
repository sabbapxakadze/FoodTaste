'use client';

import type { Log } from '@foodtaste/contracts';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { SignedInOnly } from '../../../entities/session';
import { api, ApiError, type ApiErrorCode } from '../../../shared/api';
import { styles, useErrorText } from '../../../shared/ui';
import { EditLogForm } from './EditLogForm';

export function EditLog({ id }: { id: string }) {
  return (
    <SignedInOnly next={`/logs/${id}/edit`}>
      <Loaded id={id} />
    </SignedInOnly>
  );
}

/** Asks for the log as its owner, then shows the form filled with it. */
function Loaded({ id }: { id: string }) {
  const t = useTranslations('LogPage');
  const errorText = useErrorText();
  const [log, setLog] = useState<Log>();
  const [failed, setFailed] = useState<ApiErrorCode>();

  useEffect(() => {
    api.getMyLog(id).then(setLog, (error: unknown) => {
      setFailed(error instanceof ApiError ? error.code : 'internal_error');
    });
  }, [id]);

  if (log) return <EditLogForm log={log} />;
  if (failed) {
    return (
      <p className={styles.alert} role="alert">
        {failed === 'not_found' ? t('notFound') : errorText(failed)}
      </p>
    );
  }
  return <p role="status">{t('loading')}</p>;
}
