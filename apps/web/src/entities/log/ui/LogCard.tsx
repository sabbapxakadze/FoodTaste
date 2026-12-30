'use client';

import type { Log } from '@foodtaste/contracts';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { api } from '../../../shared/api';
import { Link } from '../../../shared/i18n';
import { formatDate, formatPrice } from '../../../shared/lib';
import { Name, styles } from '../../../shared/ui';
import own from './log.module.css';

/** One log as a review in a list. */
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

  const score = (
    <span className={own.big} role="img" aria-label={t('rating', { rating: log.rating })}>
      {log.rating}
    </span>
  );
  const author = (
    <Link className={styles.link} href={`/u/${log.author.username}`}>
      {log.author.displayName}
    </Link>
  );
  const visited = (
    <Link className={own.when} href={`/logs/${log.id}`}>
      {t('visited', { date: formatDate(log.visitedOn, locale) })}
    </Link>
  );
  const worth = log.worthIt !== null && t(log.worthIt ? 'worthIt' : 'notWorthIt');
  const paid =
    log.price !== null && t('paid', { price: formatPrice(log.price, log.currency, locale) });

  return (
    <article className={onDishPage ? own.compact : own.card}>
      {log.hiddenReason !== null && (
        <p className={styles.alert}>{t('hidden', { reason: log.hiddenReason })}</p>
      )}
      {onDishPage ? (
        <>
          <p className={own.byline}>
            {score} {author}
          </p>
          <p className={styles.hint}>{visited}</p>
          {worth && <p>{worth}</p>}
          {paid && <p>{paid}</p>}
        </>
      ) : (
        <>
          <div className={own.head}>
            {score}
            <div className={own.who}>
              {author}
              {visited}
            </div>
          </div>
          <p className={own.subject}>
            <Link href={place}>
              <Name of={log.place} />
            </Link>
            {', '}
            {log.dish ? (
              <Link href={`${place}/${log.dish.slug}`}>
                <Name of={log.dish} />
              </Link>
            ) : (
              t('wholePlace')
            )}
          </p>
        </>
      )}
      {/* Plain text: React never reads it as HTML. */}
      {log.review !== null && <p className={own.review}>{log.review}</p>}
      {!onDishPage && (worth || paid) && (
        <p className={own.facts}>
          {worth && <span>{worth}</span>}
          {paid && <span>{paid}</span>}
        </p>
      )}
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
