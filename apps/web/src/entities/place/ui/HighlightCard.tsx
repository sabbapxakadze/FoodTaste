import type { Highlights } from '@foodtaste/contracts';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { api } from '../../../shared/api';
import { localName } from '../../../shared/lib/names';
import { DishCard, Name } from '../../../shared/ui';

/** One highly rated dish from the highlights, as a card. */
export function HighlightCard({
  entry,
  meta,
}: {
  entry: Highlights['topDishes'][number];
  meta?: ReactNode;
}) {
  const t = useTranslations('Places');
  const format = useFormatter();
  const locale = useLocale();
  const { dish, place, score, photo } = entry;
  const name = localName(dish, locale);

  return (
    <DishCard
      href={`/${entry.countryCode}/${entry.citySlug}/${place.slug}/${dish.slug}`}
      title={<span lang={name.lang}>{name.text}</span>}
      subtitle={<Name of={place} />}
      // The dish's name is in the same link, so the picture adds no words of its own.
      image={photo ? { src: api.photoUrl(photo.url), alt: '' } : undefined}
      score={
        score.average === null
          ? undefined
          : format.number(score.average, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
      }
      scoreNote={
        score.average === null
          ? t('noAverage', { count: score.raters })
          : t('ratings', { count: score.raters })
      }
      meta={meta}
    />
  );
}
