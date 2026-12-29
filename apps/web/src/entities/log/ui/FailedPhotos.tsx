'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';
import { Link } from '../../../shared/i18n';
import { styles, useErrorText, useFieldErrorText } from '../../../shared/ui';
import type { FailedPhoto } from '../model/log';

/** Takes the place of a form after the log was saved but not every photo was. */
export function FailedPhotos({ logId, failed }: { logId: string; failed: FailedPhoto[] }) {
  const t = useTranslations('Photos');
  const errorText = useErrorText();
  const photoText = useFieldErrorText();
  const heading = useRef<HTMLHeadingElement>(null);

  // The form is gone, so focus moves here and the result is read out.
  useEffect(() => heading.current?.focus(), []);

  return (
    <div className={styles.stack}>
      <h2 ref={heading} className={styles.heading} tabIndex={-1}>
        {t('failedTitle')}
      </h2>
      <div className={styles.alert} role="alert">
        <p>{t('failed')}</p>
        <ul>
          {failed.map(({ name, code, reason }, index) => (
            <li key={index}>
              {name}: {reason ? photoText('photo', reason) : errorText(code)}
            </li>
          ))}
        </ul>
      </div>
      <Link className={styles.button} href={`/logs/${logId}`}>
        {t('openLog')}
      </Link>
      <Link className={styles.secondary} href={`/logs/${logId}/edit`}>
        {t('tryAgain')}
      </Link>
    </div>
  );
}
