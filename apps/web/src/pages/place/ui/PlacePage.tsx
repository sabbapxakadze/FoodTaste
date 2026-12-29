import { getLocale, getTranslations } from 'next-intl/server';
import { ScoreText } from '../../../entities/log';
import { ReportButton } from '../../../features/report';
import { getPlaceInCity, orNotFound, serverApi } from '../../../shared/api/server';
import { Link } from '../../../shared/i18n';
import { formatDate, formatPrice } from '../../../shared/lib';
import { localAddress, localName } from '../../../shared/lib/names';
import { publicMetadata } from '../../../shared/metadata';
import { MapView, Name, Page, styles } from '../../../shared/ui';
import { LogFeed } from '../../../widgets/log-feed';

interface Props {
  params: Promise<{ country: string; city: string; place: string }>;
  searchParams: Promise<{ cursor?: string | string[] }>;
}

async function read({ params }: Props) {
  const { country, city, place } = await params;
  return getPlaceInCity(country, city, place);
}

/** Which page of the reviews was asked for. */
async function readCursor({ searchParams }: Props) {
  const { cursor } = await searchParams;
  return typeof cursor === 'string' ? cursor : undefined;
}

export async function generateMetadata(props: Props) {
  const { city, place } = await read(props);
  const cursor = await readCursor(props);
  const query = cursor ? `?${new URLSearchParams({ cursor })}` : '';
  const locale = await getLocale();
  const t = await getTranslations('PlacePage');
  const values = { place: localName(place, locale).text, city: localName(city, locale).text };
  return publicMetadata({
    path: `/${city.countryCode}/${city.slug}/${place.slug}${query}`,
    title: t('metaTitle', values),
    description: t('description', values),
  });
}

export async function PlacePage(props: Props) {
  const { city, place, branches } = await read(props);
  const locale = await getLocale();
  const t = await getTranslations('PlacePage');
  const tPlaces = await getTranslations('Places');
  const name = localName(place, locale).text;
  const base = `/${city.countryCode}/${city.slug}`;
  const open = place.status !== 'closed';
  const several = branches.length > 1;
  const cursor = await readCursor(props);
  const [scores, logs] = await Promise.all([
    orNotFound(serverApi.getPlaceScores(place.slug)),
    orNotFound(serverApi.getPlaceLogs(place.slug, cursor)),
  ]);

  return (
    <Page title={name}>
      <p className={styles.hint}>
        {tPlaces(`category.${place.category}`)}
        {', '}
        <Link className={styles.link} href={base}>
          <Name of={city} />
        </Link>
      </p>
      {!open && <p className={styles.alert}>{tPlaces('closedNotice')}</p>}
      <p>
        {t('placeScore')} <ScoreText score={scores.place} />
      </p>
      <Link className={styles.button} href={`/log/new?place=${place.slug}`}>
        {t('rate')}
      </Link>
      <ReportButton type="place" target={place.slug} />

      <section className={styles.section}>
        <h2 className={styles.heading}>{several ? t('branches') : t('address')}</h2>
        <ul className={styles.list}>
          {branches.map((branch) => {
            const address = localAddress(branch, locale);
            return (
              <li key={branch.id}>
                <span lang={address.text ? address.lang : undefined}>
                  {address.text || t('noAddress')}
                </span>{' '}
                {open && branch.status === 'closed' && (
                  <span className={styles.badge}>{tPlaces('closed')}</span>
                )}
              </li>
            );
          })}
        </ul>
        <MapView
          label={t('map', { place: name })}
          center={branches[0]!}
          zoom={several ? 13 : 16}
          points={branches.map(({ lat, lng }) => ({ lat, lng }))}
        />
        {open && (
          <Link
            className={styles.link}
            href={`/places/${place.slug}/branches/new?city=${city.countryCode}/${city.slug}`}
          >
            {t('addBranch')}
          </Link>
        )}
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>{t('dishes')}</h2>
        {place.dishes.length === 0 && <p>{t('noDishes')}</p>}
        <ul className={styles.list}>
          {place.dishes.map((dish) => (
            <li key={dish.slug} className={styles.item}>
              <Link className={styles.link} href={`${base}/${place.slug}/${dish.slug}`}>
                <Name of={dish} />
              </Link>
              {dish.status === 'closed' && (
                <span className={styles.badge}>{t('unavailable')}</span>
              )}
              <span className={styles.hint}>{t(`dishCategory.${dish.category}`)}</span>
              <ScoreText score={scores.dishes.find((d) => d.slug === dish.slug)?.score} />
              <span>
                {dish.lastPrice === null
                  ? t('noPrice')
                  : formatPrice(dish.lastPrice, city.currency, locale)}
                {dish.lastPrice !== null && dish.lastPriceAt && (
                  <span className={styles.hint}>
                    {' '}
                    {t('priceDate', { date: formatDate(dish.lastPriceAt, locale) })}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
        {open && (
          <Link
            className={styles.secondary}
            href={`/places/${place.slug}/dishes/new?city=${city.countryCode}/${city.slug}`}
          >
            {t('addDish')}
          </Link>
        )}
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>{t('reviews')}</h2>
        <p className={styles.hint}>{t('reviewsHelp')}</p>
        <LogFeed
          key={`${place.slug} ${cursor ?? ''}`}
          first={logs}
          source={{ type: 'place', place: place.slug }}
          path={`${base}/${place.slug}`}
          empty={t('noReviews')}
        />
      </section>
    </Page>
  );
}
