'use client';

import type { Log } from '@foodtaste/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { api } from '../../../shared/api';
import { Link } from '../../../shared/i18n';
import { formatDate, formatPrice } from '../../../shared/lib';
import { Name, styles } from '../../../shared/ui';
import { ReportButton } from '../../../features/report';
import own from './DiaryList.module.css';

/** The API sends the newest visit first, so months come out in order. */
function byMonth(logs: Log[]) {
  const months = new Map<string, Log[]>();
  for (const log of logs) {
    const month = log.visitedOn.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), log]);
  }
  return [...months];
}

/** A person's logs as a diary: a month, then a line for each visit. */
export function DiaryList({ logs }: { logs: Log[] }) {
  const t = useTranslations('Diary');
  const tCard = useTranslations('LogCard');
  const locale = useLocale();

  return (
    <div className={own.diary}>
      {byMonth(logs).map(([month, entries]) => (
        <section key={month}>
          {/* Month names come from the messages: some browsers have no Georgian ones. */}
          <h2 className={own.heading}>
            {t('monthYear', {
              month: t(`months.${Number(month.slice(5))}`),
              year: month.slice(0, 4),
            })}
          </h2>
          <ol className={own.entries}>
            {entries.map((log) => {
              const place = `/${log.countryCode}/${log.citySlug}/${log.place.slug}`;
              const [photo] = log.photos;
              return (
                <li key={log.id} className={own.entry}>
                  <time className={own.day} dateTime={log.visitedOn}>
                    <span aria-hidden="true">{Number(log.visitedOn.slice(8))}</span>
                    <span className={own.hidden}>{formatDate(log.visitedOn, locale)}</span>
                  </time>
                  {photo && (
                    <img
                      className={own.thumb}
                      src={api.photoUrl(photo.url)}
                      width={photo.width}
                      height={photo.height}
                      loading="lazy"
                      alt=""
                    />
                  )}
                  <div className={photo ? own.words : own.wide}>
                    <h3 className={own.title}>
                      {/* Stretched over the whole line. */}
                      <Link className={own.open} href={`/logs/${log.id}`}>
                        <Name of={log.dish ?? log.place} />
                      </Link>
                    </h3>
                    <p>
                      <Link className={own.placeLink} href={place}>
                        {log.dish ? <Name of={log.place} /> : tCard('wholePlace')}
                      </Link>
                    </p>
                    {(log.worthIt !== null || log.price !== null) && (
                      <p className={own.facts}>
                        {log.worthIt !== null && (
                          <span>{tCard(log.worthIt ? 'worthIt' : 'notWorthIt')}</span>
                        )}
                        {log.price !== null && (
                          <span>
                            {tCard('paid', {
                              price: formatPrice(log.price, log.currency, locale),
                            })}
                          </span>
                        )}
                      </p>
                    )}
                    {log.review !== null && <p className={own.review}>{log.review}</p>}
                  </div>
                  <span
                    className={own.score}
                    role="img"
                    aria-label={tCard('rating', { rating: log.rating })}
                  >
                    {log.rating}
                  </span>
                  {log.hiddenReason !== null && (
                    <p className={`${styles.alert} ${own.below}`}>
                      {tCard('hidden', { reason: log.hiddenReason })}
                    </p>
                  )}
                  <div className={own.report}>
                    <ReportButton type="log" target={log.id} owner={log.author.username} />
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
