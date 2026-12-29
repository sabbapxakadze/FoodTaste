import { searchQuerySchema, type City } from '@foodtaste/contracts';
import { getTranslations } from 'next-intl/server';
import { PlaceItem } from '../../../entities/place';
import { getCities, serverApi } from '../../../shared/api/server';
import { Link } from '../../../shared/i18n';
import { publicMetadata } from '../../../shared/metadata';
import { Name, Page, styles } from '../../../shared/ui';
import { SearchForm } from '../../../widgets/search-form';

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata() {
  const t = await getTranslations('Search');
  // Result pages are endless in number, so search engines are asked not to list them.
  return publicMetadata({
    path: '/search',
    title: t('title'),
    description: t('description'),
    index: false,
  });
}

export async function SearchPage({ searchParams }: Props) {
  const t = await getTranslations('Search');
  const raw = await searchParams;
  const one = (value: string | string[] | undefined) =>
    typeof value === 'string' && value !== '' ? value : undefined;
  const cities = await getCities();
  const chosen: City | undefined = cities.find(
    (c) => `${c.countryCode}/${c.slug}` === one(raw.city),
  );
  const q = one(raw.q);
  const category = one(raw.category);
  const asked = searchQuerySchema.safeParse({
    q: q ?? '',
    country: chosen?.countryCode,
    city: chosen?.slug,
    category,
  });
  const found = asked.success ? await serverApi.search(asked.data) : undefined;
  const nothing = found && found.places.length === 0 && found.dishes.length === 0;

  return (
    <Page title={t('title')}>
      <SearchForm cities={cities} q={q} city={one(raw.city)} category={category} />
      {q !== undefined && !found && <p role="alert">{t('badQuery')}</p>}
      {nothing && <p role="status">{t('nothing')}</p>}
      {found && found.places.length > 0 && (
        <section className={styles.section}>
          <h2 className={styles.heading}>{t('places')}</h2>
          <ul className={styles.list}>
            {found.places.map((place) => (
              <PlaceItem
                key={`${place.citySlug}/${place.slug}`}
                place={place}
                country={place.countryCode}
                city={place.citySlug}
              />
            ))}
          </ul>
        </section>
      )}
      {found && found.dishes.length > 0 && (
        <section className={styles.section}>
          <h2 className={styles.heading}>{t('dishes')}</h2>
          <ul className={styles.list}>
            {found.dishes.map((dish) => (
              <li
                key={`${dish.citySlug}/${dish.place.slug}/${dish.slug}`}
                className={styles.item}
              >
                <Link
                  className={styles.link}
                  href={`/${dish.countryCode}/${dish.citySlug}/${dish.place.slug}/${dish.slug}`}
                >
                  <Name of={dish} />
                </Link>
                <span className={styles.hint}>
                  <Name of={dish.place} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Page>
  );
}
