import { placeCategorySchema } from '@foodtaste/contracts';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { HighlightCard } from '../../../entities/place';
import { api } from '../../../shared/api';
import { getCity, getHighlights, orNotFound, serverApi } from '../../../shared/api/server';
import { Link } from '../../../shared/i18n';
import { localName } from '../../../shared/lib/names';
import { publicMetadata } from '../../../shared/metadata';
import { CardGrid, Name, Page, styles } from '../../../shared/ui';
import own from './CityPage.module.css';
import { PlaceList } from './PlaceList';

interface Props {
  params: Promise<{ country: string; city: string }>;
  searchParams: Promise<{ category?: string | string[]; cursor?: string | string[] }>;
}

async function read({ params, searchParams }: Props) {
  const { country, city: slug } = await params;
  const query = await searchParams;
  const category = placeCategorySchema.safeParse(query.category).data;
  const cursor = typeof query.cursor === 'string' ? query.cursor : undefined;
  return { city: await getCity(country, slug), category, cursor };
}

export async function generateMetadata(props: Props) {
  const { city, category, cursor } = await read(props);
  const t = await getTranslations('CityPage');
  const name = localName(city, await getLocale()).text;
  const query = new URLSearchParams({
    ...(category && { category }),
    ...(cursor && { cursor }),
  }).toString();
  return publicMetadata({
    path: `/${city.countryCode}/${city.slug}${query && `?${query}`}`,
    title: t('title', { city: name }),
    description: t('description', { city: name }),
  });
}

export async function CityPage(props: Props) {
  const { city, category, cursor } = await read(props);
  const t = await getTranslations('CityPage');
  const tPlaces = await getTranslations('Places');
  const locale = await getLocale();
  const format = await getFormatter();
  const name = localName(city, locale).text;
  const [places, { topDishes, placePhotos }] = await Promise.all([
    orNotFound(
      serverApi.getPlaces({ country: city.countryCode, city: city.slug, category, cursor }),
    ),
    getHighlights(city.countryCode, city.slug),
  ]);
  const base = `/${city.countryCode}/${city.slug}`;

  // The best dishes open the city's page; a filtered or later page goes straight to the places.
  const showTop = !category && !cursor;
  const lead = showTop ? topDishes.find((entry) => entry.photo !== null) : undefined;
  const rest = showTop ? topDishes.filter((entry) => entry !== lead).slice(0, 6) : [];
  const leadName = lead && localName(lead.dish, locale);

  return (
    <Page wide title={t('title', { city: name })}>
      {lead?.photo && leadName && (
        <Link className={own.lead} href={`${base}/${lead.place.slug}/${lead.dish.slug}`}>
          <img
            className={own.photo}
            src={api.photoUrl(lead.photo.url)}
            width={lead.photo.width}
            height={lead.photo.height}
            alt=""
          />
          <span className={own.caption}>
            <span className={own.words}>
              <span className={own.dish} lang={leadName.lang}>
                {leadName.text}
              </span>
              <span className={own.at}>
                <Name of={lead.place} />
              </span>
            </span>
            {lead.score.average !== null && (
              <span className={own.score}>
                <strong className={own.number}>
                  {format.number(lead.score.average, {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  })}
                </strong>
                <span>{tPlaces('outOfRatings', { count: lead.score.raters })}</span>
              </span>
            )}
          </span>
        </Link>
      )}

      {rest.length > 0 && (
        <section className={own.section}>
          <h2 className={own.heading}>{lead ? t('moreTitle') : t('topTitle')}</h2>
          {[rest.filter((entry) => entry.photo), rest.filter((entry) => !entry.photo)].map(
            (group, index) =>
              group.length > 0 && (
                <CardGrid key={index}>
                  {group.map((entry) => (
                    <HighlightCard key={`${entry.place.slug}/${entry.dish.slug}`} entry={entry} />
                  ))}
                </CardGrid>
              ),
          )}
        </section>
      )}

      <section className={own.section}>
        <h2 className={own.heading}>{t('placesTitle')}</h2>
        <nav aria-label={t('filter')}>
          <ul className={styles.chips}>
            {[undefined, ...placeCategorySchema.options].map((value) => (
              <li key={value ?? 'all'}>
                <Link
                  className={styles.chip}
                  transitionTypes={['filter']}
                  href={value ? `${base}?category=${value}` : base}
                  aria-current={value === category ? 'true' : undefined}
                  scroll={false}
                >
                  {value ? tPlaces(`category.${value}`) : tPlaces('allCategories')}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <PlaceList
          key={`${category ?? ''} ${cursor ?? ''}`}
          country={city.countryCode}
          city={city.slug}
          category={category}
          first={places}
          photos={Object.fromEntries(
            placePhotos.map(({ placeSlug, photo }) => [placeSlug, photo.url]),
          )}
        />
        <Link
          className={`${styles.secondary} ${own.add}`}
          href={`/places/new?city=${city.countryCode}/${city.slug}`}
        >
          {t('addPlace')}
        </Link>
      </section>
    </Page>
  );
}
