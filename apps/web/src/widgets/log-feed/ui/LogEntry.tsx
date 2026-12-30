'use client';

import type { Log } from '@foodtaste/contracts';
import { LogCard } from '../../../entities/log';
import { ReportButton } from '../../../features/report';

/** A log with its report controls. */
export function LogEntry({ log, onDishPage }: { log: Log; onDishPage?: boolean }) {
  return (
    <LogCard
      log={log}
      onDishPage={onDishPage}
      report={(type, id) => (
        <ReportButton type={type} target={id} owner={log.author.username} quiet={onDishPage} />
      )}
    />
  );
}
