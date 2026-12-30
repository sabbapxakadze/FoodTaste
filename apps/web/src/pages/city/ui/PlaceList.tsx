'use client';

import type { PlaceCategory, PlaceList as Places } from '@foodtaste/contracts';
import { useTranslations } from 'next-intl';
import { useState, type MouseEvent } from 'react';
import { PlaceItem } from '../../../entities/place';
import { api, ApiError, type ApiErrorCode } from '../../../shared/api';
import { Link } from '../../../shared/i18n';
import { CardGrid, styles, useErrorText } from '../../../shared/ui';

/**
 * "Load more" is a real link to the next page, for search engines and for before scripts run.
 * With scripts it adds the next places below instead.
 */
export function PlaceList({
  country,
  city,
  category,
  first,
  photos,
}: {
  country: string;
  city: string;
  category?: PlaceCategory;
  first: Places;
  /** Paths of pictures by place slug, for the places that have one. */
  photos: Record<string, string>;
}) {
  const t = useTranslations('CityPage');
  const errorText = useErrorText();
  const [list, setList] = useState(first);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState<ApiErrorCode>();

  async function more(event: MouseEvent, cursor: string) {
    // Opening in a new tab still works.
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setFailed(undefined);
    try {
      const next = await api.getPlaces({ country, city, category, cursor });
      setList((now) => ({ data: [...now.data, ...next.data], nextCursor: next.nextCursor }));
    } catch (error) {
      setFailed(error instanceof ApiError ? error.code : 'internal_error');
    } finally {
      setPending(false);
    }
  }

  if (list.data.length === 0) return <p className={styles.empty}>{t('empty')}</p>;

  const query = new URLSearchParams({
    ...(category && { category }),
    ...(list.nextCursor && { cursor: list.nextCursor }),
  });

  return (
    <>
      <CardGrid>
        {list.data.map((place) => (
          <PlaceItem
            key={place.slug}
            place={place}
            country={country}
            city={city}
            photo={photos[place.slug] && api.photoUrl(photos[place.slug]!)}
          />
        ))}
      </CardGrid>
      {failed && (
        <p className={styles.alert} role="alert">
          {errorText(failed)}
        </p>
      )}
      <p className={styles.hint} role="status">
        {t('shown', { count: list.data.length })}
      </p>
      {list.nextCursor && (
        <Link
          className={styles.secondary}
          href={`/${country}/${city}?${query}`}
          onClick={(event) => void more(event, list.nextCursor!)}
          aria-disabled={pending}
        >
          {t('more')}
        </Link>
      )}
    </>
  );
}
