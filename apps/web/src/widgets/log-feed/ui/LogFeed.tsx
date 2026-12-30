'use client';

import type { LogList } from '@foodtaste/contracts';
import { useTranslations } from 'next-intl';
import { useState, type MouseEvent } from 'react';
import { api, ApiError, type ApiErrorCode } from '../../../shared/api';
import { Link } from '../../../shared/i18n';
import { styles, useErrorText } from '../../../shared/ui';
import { DiaryList } from './DiaryList';
import { LogEntry } from './LogEntry';
import own from './LogFeed.module.css';

/** Where the next logs come from. */
export type LogSource =
  | { type: 'place'; place: string }
  | { type: 'dish'; place: string; dish: string }
  | { type: 'user'; username: string }
  | { type: 'mine' };

function load(source: LogSource, cursor: string) {
  if (source.type === 'place') return api.getPlaceLogs(source.place, cursor);
  if (source.type === 'dish') return api.getDishLogs(source.place, source.dish, cursor);
  if (source.type === 'user') return api.getUserLogs(source.username, cursor);
  return api.getMyLogs(cursor);
}

/**
 * "Load more" is a real link to the next page, for search engines and for before scripts run.
 * With scripts it adds the next logs below instead.
 */
export function LogFeed({
  first,
  source,
  path,
  empty,
}: {
  first: LogList;
  source: LogSource;
  /** The page's own address, for the link to the next page. */
  path: string;
  empty: string;
}) {
  const t = useTranslations('LogFeed');
  const onDishPage = source.type === 'dish';
  const errorText = useErrorText();
  // Only the later pages are kept here, so that a refreshed first page is shown as it arrives.
  const [later, setLater] = useState<LogList>();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState<ApiErrorCode>();
  const logs = [...first.data, ...(later?.data ?? [])];
  const cursor = later ? later.nextCursor : first.nextCursor;

  async function more(event: MouseEvent, from: string) {
    // Opening in a new tab still works.
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setFailed(undefined);
    try {
      const next = await load(source, from);
      setLater((now) => ({
        data: [...(now?.data ?? []), ...next.data],
        nextCursor: next.nextCursor,
      }));
    } catch (error) {
      setFailed(error instanceof ApiError ? error.code : 'internal_error');
    } finally {
      setPending(false);
    }
  }

  if (logs.length === 0) return <p className={onDishPage ? undefined : styles.empty}>{empty}</p>;
  // One person's logs read as a diary; a place's or a dish's as reviews.
  const diary = source.type === 'user' || source.type === 'mine';

  return (
    <>
      {diary ? (
        <DiaryList logs={logs} />
      ) : (
        <ul className={onDishPage ? own.cards : styles.list}>
          {logs.map((log) => (
            <li key={log.id} className={onDishPage ? own.card : styles.item}>
              <LogEntry log={log} onDishPage={onDishPage} />
            </li>
          ))}
        </ul>
      )}
      {failed && (
        <p className={styles.alert} role="alert">
          {errorText(failed)}
        </p>
      )}
      <p className={styles.hint} role="status">
        {t('shown', { count: logs.length })}
      </p>
      {cursor && (
        <Link
          className={styles.secondary}
          href={`${path}?cursor=${encodeURIComponent(cursor)}`}
          onClick={(event) => void more(event, cursor)}
          aria-disabled={pending}
        >
          {t('more')}
        </Link>
      )}
    </>
  );
}
