'use client';

import type { Log } from '@foodtaste/contracts';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { api } from '../../../shared/api';
import { Link } from '../../../shared/i18n';
import { formatDate, formatPrice, localName } from '../../../shared/lib';
import { Name, styles } from '../../../shared/ui';
import own from './story.module.css';

/** The whole of one log's own page: the photo, the score, then the words. */
export function LogStory({
  log,
  report,
  children,
}: {
  log: Log;
  report?: (type: 'log' | 'photo', id: string) => ReactNode;
  /** The owner's controls. */
  children?: ReactNode;
}) {
  const t = useTranslations('LogCard');
  const tPage = useTranslations('LogPage');
  const locale = useLocale();
  const place = `/${log.countryCode}/${log.citySlug}/${log.place.slug}`;
  const subject = log.dish ?? log.place;
  const name = localName(subject, locale);
  // The other language under the name, when there are both.
  const other = localName(subject, locale === 'ka' ? 'en' : 'ka');
  const [lead, ...more] = log.photos;
  const alt = (number: number) => t('photo', { number, name: log.author.displayName });

  return (
    <article className={own.story}>
      <header className={lead ? own.hero : own.heroEmpty}>
        {lead && (
          <a className={own.lead} href={api.photoUrl(lead.url)}>
            <img
              className={own.leadImage}
              src={api.photoUrl(lead.url)}
              width={lead.width}
              height={lead.height}
              alt={alt(1)}
            />
          </a>
        )}
        <div className={own.head}>
          <div className={own.titles}>
            <h1 className={own.name} lang={name.lang}>
              {name.text}
            </h1>
            {other.text !== name.text && (
              <p className={own.other} lang={other.lang}>
                {other.text}
              </p>
            )}
            <p className={own.where}>
              {log.dish ? (
                <Link href={place}>
                  <Name of={log.place} />
                </Link>
              ) : (
                <Link href={place}>{t('wholePlace')}</Link>
              )}
              {log.dish && (
                <Link href={`${place}/${log.dish.slug}`}>{tPage('allOfDish')}</Link>
              )}
            </p>
          </div>
          <p className={own.score} role="img" aria-label={t('rating', { rating: log.rating })}>
            <strong>{log.rating}</strong>
            <span>{tPage('outOf')}</span>
          </p>
        </div>
      </header>

      <div className={own.body}>
        {log.hiddenReason !== null && (
          <p className={styles.alert}>{t('hidden', { reason: log.hiddenReason })}</p>
        )}
        {lead && report && <div className={own.leadReport}>{report('photo', lead.id)}</div>}

        {/* Plain text: React never reads it as HTML. */}
        {log.review !== null && <p className={own.review}>{log.review}</p>}

        <div className={own.byline}>
          <p>
            <Link className={own.author} href={`/u/${log.author.username}`}>
              {log.author.displayName}
            </Link>
            <Link className={own.when} href={`/logs/${log.id}`}>
              {t('visited', { date: formatDate(log.visitedOn, locale) })}
            </Link>
          </p>
          {log.worthIt !== null && (
            <p className={own.fact}>{t(log.worthIt ? 'worthIt' : 'notWorthIt')}</p>
          )}
          {log.price !== null && (
            <p className={own.fact}>
              {t('paid', { price: formatPrice(log.price, log.currency, locale) })}
            </p>
          )}
        </div>

        {more.length > 0 && (
          <ul className={own.gallery} aria-label={tPage('photos')}>
            {more.map((photo, index) => (
              <li key={photo.id}>
                <a href={api.photoUrl(photo.url)}>
                  <img
                    className={own.shot}
                    src={api.photoUrl(photo.url)}
                    width={photo.width}
                    height={photo.height}
                    loading="lazy"
                    alt={alt(index + 2)}
                  />
                </a>
                {report?.('photo', photo.id)}
              </li>
            ))}
          </ul>
        )}

        {report?.('log', log.id)}
        {children}
      </div>
    </article>
  );
}
