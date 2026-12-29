import { getLocale, getTranslations } from 'next-intl/server';
import { ScoreText } from '../../../entities/log';
import { getDish, getPlaceInCity, orNotFound, serverApi } from '../../../shared/api/server';
import { Link } from '../../../shared/i18n';
import { formatDate, formatPrice } from '../../../shared/lib';
import { localAddress, localName } from '../../../shared/lib/names';
import { publicMetadata } from '../../../shared/metadata';
import { Name, Page, styles } from '../../../shared/ui';
import { LogFeed } from '../../../widgets/log-feed';

interface Props {
  params: Promise<{ country: string; city: string; place: string; dish: string }>;
  searchParams: Promise<{ cursor?: string | string[] }>;
}

async function read({ params }: Props) {
  const { country, city, place, dish } = await params;
  const [{ city: found }, detail] = await Promise.all([
    getPlaceInCity(country, city, place),
    getDish(place, dish),
  ]);
  const branches = detail.branches.filter(
    (branch) => branch.countryCode === country && branch.citySlug === city,
  );
  return { city: found, ...detail, branches };
}

/** Which page of the reviews was asked for. */
async function readCursor({ searchParams }: Props) {
  const { cursor } = await searchParams;
  return typeof cursor === 'string' ? cursor : undefined;
}

export async function generateMetadata(props: Props) {
  const { city, dish, place } = await read(props);
  const cursor = await readCursor(props);
  const query = cursor ? `?${new URLSearchParams({ cursor })}` : '';
  const locale = await getLocale();
  const t = await getTranslations('DishPage');
  const values = {
    dish: localName(dish, locale).text,
    place: localName(place, locale).text,
    city: localName(city, locale).text,
  };
  return publicMetadata({
    path: `/${city.countryCode}/${city.slug}/${place.slug}/${dish.slug}${query}`,
    title: t('metaTitle', values),
    description: t('description', values),
  });
}

export async function DishPage(props: Props) {
  const { city, dish, place, branches } = await read(props);
  const locale = await getLocale();
  const t = await getTranslations('DishPage');
  const tPlace = await getTranslations('PlacePage');
  const tPlaces = await getTranslations('Places');
  const price = (value: string | null, at: string | null) =>
    value === null ? (
      tPlace('noPrice')
    ) : (
      <>
        {formatPrice(value, city.currency, locale)}
        {at && (
          <span className={styles.hint}> {tPlace('priceDate', { date: formatDate(at, locale) })}</span>
        )}
      </>
    );
  const cursor = await readCursor(props);
  const [scores, logs] = await Promise.all([
    orNotFound(serverApi.getPlaceScores(place.slug)),
    orNotFound(serverApi.getDishLogs(place.slug, dish.slug, cursor)),
  ]);

  return (
    <Page title={localName(dish, locale).text}>
      <p className={styles.hint}>
        {tPlace(`dishCategory.${dish.category}`)}
        {', '}
        <Link className={styles.link} href={`/${city.countryCode}/${city.slug}/${place.slug}`}>
          <Name of={place} />
        </Link>
      </p>
      {dish.status === 'closed' && <p className={styles.alert}>{t('unavailable')}</p>}
      <p>
        {t('score')} <ScoreText score={scores.dishes.find((d) => d.slug === dish.slug)?.score} />
      </p>
      <Link className={styles.button} href={`/log/new?place=${place.slug}&dish=${dish.slug}`}>
        {t('rate')}
      </Link>

      <section className={styles.section}>
        <h2 className={styles.heading}>{t('latestPrice')}</h2>
        <p>{price(dish.lastPrice, dish.lastPriceAt)}</p>
        {branches.length > 1 && (
          <ul className={styles.list}>
            {branches.map((branch) => {
              const address = localAddress(branch, locale);
              return (
                <li key={branch.id} className={styles.item}>
                  <span lang={address.text ? address.lang : undefined}>
                    {address.text || tPlace('noAddress')}
                  </span>
                  {branch.status === 'closed' && (
                    <span className={styles.badge}>{tPlaces('closed')}</span>
                  )}
                  <span>{price(branch.lastPrice, branch.lastPriceAt)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>{t('reviews')}</h2>
        <LogFeed
          key={`${place.slug} ${dish.slug} ${cursor ?? ''}`}
          first={logs}
          source={{ type: 'dish', place: place.slug, dish: dish.slug }}
          path={`/${city.countryCode}/${city.slug}/${place.slug}/${dish.slug}`}
          empty={t('noReviews')}
        />
      </section>
    </Page>
  );
}
