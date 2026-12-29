import type { PlaceSummary } from '@foodtaste/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '../../../shared/i18n';
import { localAddress } from '../../../shared/lib/names';
import { Name, styles } from '../../../shared/ui';

/** One place in a list. `extra` is a line such as a distance. */
export function PlaceItem({
  place,
  country,
  city,
  extra,
}: {
  place: PlaceSummary;
  country: string;
  city: string;
  extra?: string;
}) {
  const t = useTranslations('Places');
  const locale = useLocale();
  const address = localAddress(place, locale);

  return (
    <li className={styles.item}>
      <Link className={styles.link} href={`/${country}/${city}/${place.slug}`}>
        <Name of={place} />
      </Link>
      {place.status === 'closed' && <span className={styles.badge}>{t('closed')}</span>}
      <span className={styles.hint}>{t(`category.${place.category}`)}</span>
      {address.text && (
        <span className={styles.hint} lang={address.lang}>
          {address.text}
        </span>
      )}
      {extra && <span className={styles.hint}>{extra}</span>}
    </li>
  );
}
