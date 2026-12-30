'use client';

import type { Log } from '@foodtaste/contracts';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { api } from '../../../shared/api';
import { Link } from '../../../shared/i18n';
import { formatDate, formatPrice } from '../../../shared/lib';
import { Name, styles } from '../../../shared/ui';
import own from './log.module.css';

/** One log: a review in a list, or the whole of its own page. */
export function LogCard({
  log,
  report,
  onDishPage,
}: {
  log: Log;
  /** The dish page already names the dish and the place. */
  onDishPage?: boolean;
  /** The report control for the log itself or one of its photos. */
  report?: (type: 'log' | 'photo', id: string) => ReactNode;
}) {
  const t = useTranslations('LogCard');
  const locale = useLocale();
  const place = `/${log.countryCode}/${log.citySlug}/${log.place.slug}`;

  return (
    <article className={onDishPage ? own.compact : styles.stack}>
      {log.hiddenReason !== null && (
        <p className={styles.alert}>{t('hidden', { reason: log.hiddenReason })}</p>
      )}
      <p className={onDishPage ? own.byline : undefined}>
        {onDishPage ? (
          <span className={own.big} role="img" aria-label={t('rating', { rating: log.rating })}>
            {log.rating}
          </span>
        ) : (
          <span className={own.score}>{t('rating', { rating: log.rating })}</span>
        )}{' '}
        <Link className={styles.link} href={`/u/${log.author.username}`}>
          {log.author.displayName}
        </Link>
      </p>
      {!onDishPage && (
        <p>
          <Link className={styles.link} href={place}>
            <Name of={log.place} />
          </Link>
          {', '}
          {log.dish ? (
            <Link className={styles.link} href={`${place}/${log.dish.slug}`}>
              <Name of={log.dish} />
            </Link>
          ) : (
            t('wholePlace')
          )}
        </p>
      )}
      <p className={styles.hint}>
        <Link className={styles.link} href={`/logs/${log.id}`}>
          {t('visited', { date: formatDate(log.visitedOn, locale) })}
        </Link>
      </p>
      {log.worthIt !== null && <p>{t(log.worthIt ? 'worthIt' : 'notWorthIt')}</p>}
      {log.price !== null && (
        <p>{t('paid', { price: formatPrice(log.price, log.currency, locale) })}</p>
      )}
      {/* Plain text: React never reads it as HTML. */}
      {log.review !== null && <p className={own.review}>{log.review}</p>}
      {log.photos.length > 0 && (
        <ul className={own.photos}>
          {log.photos.map((photo, index) => (
            <li key={photo.id} className={own.photo}>
              <a href={api.photoUrl(photo.url)}>
                <img
                  className={own.image}
                  src={api.photoUrl(photo.url)}
                  width={photo.width}
                  height={photo.height}
                  loading="lazy"
                  alt={t('photo', { number: index + 1, name: log.author.displayName })}
                />
              </a>
              {report?.('photo', photo.id)}
            </li>
          ))}
        </ul>
      )}
      {report?.('log', log.id)}
    </article>
  );
}
