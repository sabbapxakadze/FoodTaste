import { searchQuerySchema, type City } from '@foodtaste/contracts';
import { getLocale, getTranslations } from 'next-intl/server';
import { HighlightCard, PlaceItem } from '../../../entities/place';
import { getCities, getHighlights, serverApi } from '../../../shared/api/server';
import { Link } from '../../../shared/i18n';
import { localName } from '../../../shared/lib/names';
import { publicMetadata } from '../../../shared/metadata';
import { CardGrid, DishCard, Name, Page, styles } from '../../../shared/ui';
import { SearchForm } from '../../../widgets/search-form';
import own from './SearchPage.module.css';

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
  const locale = await getLocale();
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
  const [found, { topDishes }] = await Promise.all([
    asked.success ? serverApi.search(asked.data) : undefined,
    // Gives found dishes their picture and score, and fills the page before a search.
    getHighlights(chosen?.countryCode, chosen?.slug),
  ]);
  const nothing = found && found.places.length === 0 && found.dishes.length === 0;

  const known = (entry: { citySlug: string; place: { slug: string }; slug: string }) =>
    topDishes.find(
      (top) =>
        top.citySlug === entry.citySlug &&
        top.place.slug === entry.place.slug &&
        top.dish.slug === entry.slug,
    );
  const cityName = (slug: string) => {
    const city = cities.find((c) => c.slug === slug);
    return city ? localName(city, locale).text : undefined;
  };

  return (
    <Page wide title={t('title')}>
      <SearchForm cities={cities} q={q} city={one(raw.city)} category={category} />
      {q !== undefined && !found && (
        <p className={styles.alert} role="alert">
          {t('badQuery')}
        </p>
      )}

      {nothing && (
        <div className={own.nothing}>
          <p className={own.nothingWords} role="status">
            {t('nothing')}
          </p>
          <Link className={styles.secondary} href="/places/new">
            {t('addPlace')}
          </Link>
        </div>
      )}

      {found && found.dishes.length > 0 && (
        <section className={own.section}>
          <h2 className={own.heading}>{t('dishes')}</h2>
          <CardGrid>
            {found.dishes.map((dish) => {
              const key = `${dish.citySlug}/${dish.place.slug}/${dish.slug}`;
              const top = known(dish);
              return top ? (
                <HighlightCard key={key} entry={top} meta={cityName(dish.citySlug)} />
              ) : (
                <DishCard
                  key={key}
                  href={`/${dish.countryCode}/${dish.citySlug}/${dish.place.slug}/${dish.slug}`}
                  title={<Name of={dish} />}
                  subtitle={<Name of={dish.place} />}
                  meta={cityName(dish.citySlug)}
                />
              );
            })}
          </CardGrid>
        </section>
      )}

      {found && found.places.length > 0 && (
        <section className={own.section}>
          <h2 className={own.heading}>{t('places')}</h2>
          <CardGrid>
            {found.places.map((place) => (
              <PlaceItem
                key={`${place.citySlug}/${place.slug}`}
                place={place}
                country={place.countryCode}
                city={place.citySlug}
              />
            ))}
          </CardGrid>
        </section>
      )}

      {(!found || nothing) && topDishes.length > 0 && (
        <section className={own.section}>
          <h2 className={own.heading}>{t('topTitle')}</h2>
          <CardGrid>
            {topDishes.slice(0, 8).map((entry) => (
              <HighlightCard
                key={`${entry.citySlug}/${entry.place.slug}/${entry.dish.slug}`}
                entry={entry}
                meta={cityName(entry.citySlug)}
              />
            ))}
          </CardGrid>
        </section>
      )}
    </Page>
  );
}
