'use client';

import type { Log } from '@foodtaste/contracts';
import type { ReactNode } from 'react';
import { LogCard, LogStory } from '../../../entities/log';
import { ReportButton } from '../../../features/report';

/** A log with its report controls. */
export function LogEntry({
  log,
  onDishPage,
  page,
  children,
}: {
  log: Log;
  onDishPage?: boolean;
  /** The whole of the log's own page, with the owner's controls as children. */
  page?: boolean;
  children?: ReactNode;
}) {
  const report = (type: 'log' | 'photo', id: string) => (
    <ReportButton type={type} target={id} owner={log.author.username} />
  );
  if (page) {
    return (
      <LogStory log={log} report={report}>
        {children}
      </LogStory>
    );
  }
  return <LogCard log={log} onDishPage={onDishPage} report={report} />;
}
