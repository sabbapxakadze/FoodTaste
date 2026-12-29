import { placeCategorySchema } from '@foodtaste/contracts';
import { getLocale, getTranslations } from 'next-intl/server';
import { getCity, orNotFound, serverApi } from '../../../shared/api/server';
import { Link } from '../../../shared/i18n';
import { localName } from '../../../shared/lib/names';
import { publicMetadata } from '../../../shared/metadata';
import { Page, styles } from '../../../shared/ui';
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
  const name = localName(city, await getLocale()).text;
  const places = await orNotFound(
    serverApi.getPlaces({ country: city.countryCode, city: city.slug, category, cursor }),
  );
  const base = `/${city.countryCode}/${city.slug}`;

  return (
    <Page title={t('title', { city: name })}>
      <nav aria-label={t('filter')}>
        <ul className={styles.links}>
          {[undefined, ...placeCategorySchema.options].map((value) => (
            <li key={value ?? 'all'}>
              <Link
                className={value === category ? `${styles.link} ${styles.current}` : styles.link}
                href={value ? `${base}?category=${value}` : base}
                aria-current={value === category ? 'true' : undefined}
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
      />
      <Link
        className={styles.secondary}
        href={`/places/new?city=${city.countryCode}/${city.slug}`}
      >
        {t('addPlace')}
      </Link>
    </Page>
  );
}
