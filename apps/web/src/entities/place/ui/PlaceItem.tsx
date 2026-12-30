import type { PlaceSummary } from '@foodtaste/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '../../../shared/i18n';
import { localAddress } from '../../../shared/lib/names';
import { Name } from '../../../shared/ui';
import own from './PlaceItem.module.css';

/**
 * One place as a row, inside a CardGrid. A photo of one of its dishes sits at the end of the row,
 * so the names line up whether there is one or not.
 */
export function PlaceItem({
  place,
  country,
  city,
  photo,
}: {
  place: PlaceSummary;
  country: string;
  city: string;
  /** Address of the picture, ready for an image tag. */
  photo?: string;
}) {
  const t = useTranslations('Places');
  const locale = useLocale();
  const address = localAddress(place, locale);

  return (
    <li className={own.card}>
      <Link className={own.link} href={`/${country}/${city}/${place.slug}`}>
        <span className={own.words}>
          <span className={own.name}>
            <Name of={place} />
          </span>
          <span className={own.meta}>{t(`category.${place.category}`)}</span>
          {address.text && (
            <span className={own.meta} lang={address.lang}>
              {address.text}
            </span>
          )}
          {place.status === 'closed' && <span className={own.closed}>{t('closed')}</span>}
        </span>
        {photo && <img className={own.photo} src={photo} alt="" loading="lazy" />}
      </Link>
    </li>
  );
}
