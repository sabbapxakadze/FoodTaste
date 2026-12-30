import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { ReportButton } from '../../../features/report';
import { api } from '../../../shared/api';
import { getHighlights, getPlaceInCity, orNotFound, serverApi } from '../../../shared/api/server';
import { Link } from '../../../shared/i18n';
import { formatDate, formatPrice } from '../../../shared/lib';
import { localAddress, localName } from '../../../shared/lib/names';
import { publicMetadata } from '../../../shared/metadata';
import { CardGrid, DishCard, MapView, Name, styles } from '../../../shared/ui';
import { LogFeed } from '../../../widgets/log-feed';
import own from './PlacePage.module.css';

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
  const format = await getFormatter();
  const t = await getTranslations('PlacePage');
  const tPlaces = await getTranslations('Places');
  const name = localName(place, locale);
  // The other language under the name, when the place has both.
  const other = localName(place, locale === 'ka' ? 'en' : 'ka');
  const base = `/${city.countryCode}/${city.slug}`;
  const open = place.status !== 'closed';
  const several = branches.length > 1;
  const cursor = await readCursor(props);
  const [scores, logs, highlights] = await Promise.all([
    orNotFound(serverApi.getPlaceScores(place.slug)),
    orNotFound(serverApi.getPlaceLogs(place.slug, cursor)),
    getHighlights(city.countryCode, city.slug),
  ]);

  const oneDecimal = (value: number) =>
    format.number(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  // Pictures of its best dishes first, then those from reviews of the place.
  const dishPhotos = new Map(
    highlights.topDishes
      .filter((entry) => entry.place.slug === place.slug && entry.photo)
      .map((entry) => [entry.dish.slug, entry.photo!]),
  );
  const [lead, ...more] = [
    ...[...dishPhotos].map(([slug, photo]) => {
      const dish = place.dishes.find((entry) => entry.slug === slug);
      return { ...photo, alt: localName(dish ?? place, locale).text };
    }),
    ...logs.data.flatMap((log) =>
      log.photos.map((photo) => ({
        ...photo,
        alt: t('photoBy', { name: log.author.displayName }),
      })),
    ),
  ];

  return (
    <main className={own.page}>
      <div className={lead ? own.hero : own.heroEmpty}>
        {lead && (
          <img
            className={own.photo}
            src={api.photoUrl(lead.url)}
            width={lead.width}
            height={lead.height}
            alt={lead.alt}
          />
        )}
        <div className={own.head}>
          <div className={own.titles}>
            <h1 className={own.name} lang={name.lang}>
              {name.text}
            </h1>
            {other.text !== name.text && (
              <p className={own.other} lang={other.lang}>
                {other.text}
              </p>
            )}
            <p className={own.where}>
              {tPlaces(`category.${place.category}`)},{' '}
              <Link className={own.cityLink} href={base}>
                <Name of={city} />
              </Link>
            </p>
          </div>
          <p className={own.score}>
            {scores.place.average !== null ? (
              <>
                <strong className={own.number}>{oneDecimal(scores.place.average)}</strong>
                <span>{t('outOf', { count: scores.place.raters })}</span>
              </>
            ) : (
              <span className={own.tooFew}>{t('tooFew', { count: scores.place.raters })}</span>
            )}
          </p>
        </div>
      </div>

      <div className={own.body}>
        {!open && <p className={styles.alert}>{tPlaces('closedNotice')}</p>}
        <div className={own.actions}>
          <Link className={`${styles.button} ${own.rate}`} href={`/log/new?place=${place.slug}`}>
            {t('rate')}
          </Link>
          <ReportButton type="place" target={place.slug} />
        </div>

        {more.length > 0 && (
          <ul className={own.strip} aria-label={t('photos')}>
            {more.map((photo) => (
              <li key={photo.id} className={own.shot}>
                <a href={api.photoUrl(photo.url)}>
                  <img
                    className={own.shotImage}
                    src={api.photoUrl(photo.url)}
                    width={photo.width}
                    height={photo.height}
                    loading="lazy"
                    alt={photo.alt}
                  />
                </a>
              </li>
            ))}
          </ul>
        )}

        <section className={own.section}>
          <h2 className={own.heading}>{t('dishes')}</h2>
          {place.dishes.length === 0 ? (
            <p className={styles.empty}>{t('noDishes')}</p>
          ) : (
            <CardGrid>
              {place.dishes.map((dish) => {
                const score = scores.dishes.find((entry) => entry.slug === dish.slug)?.score;
                const photo = dishPhotos.get(dish.slug);
                return (
                  <DishCard
                    key={dish.slug}
                    href={`${base}/${place.slug}/${dish.slug}`}
                    title={<Name of={dish} />}
                    subtitle={
                      <>
                        {t(`dishCategory.${dish.category}`)}
                        {dish.status === 'closed' && (
                          <span className={own.gone}> {t('unavailable')}</span>
                        )}
                      </>
                    }
                    image={photo ? { src: api.photoUrl(photo.url), alt: '' } : undefined}
                    score={score && score.average !== null ? oneDecimal(score.average) : undefined}
                    scoreNote={
                      score && score.average !== null
                        ? tPlaces('ratings', { count: score.raters })
                        : tPlaces('noAverage', { count: score?.raters ?? 0 })
                    }
                    meta={
                      dish.lastPrice === null ? (
                        t('noPrice')
                      ) : (
                        <span className={own.price}>
                          <strong>{formatPrice(dish.lastPrice, city.currency, locale)}</strong>
                          {dish.lastPriceAt && (
                            <span>{t('priceDate', { date: formatDate(dish.lastPriceAt, locale) })}</span>
                          )}
                        </span>
                      )
                    }
                  />
                );
              })}
            </CardGrid>
          )}
          {open && (
            <Link
              className={`${styles.secondary} ${own.add}`}
              href={`/places/${place.slug}/dishes/new?city=${city.countryCode}/${city.slug}`}
            >
              {t('addDish')}
            </Link>
          )}
        </section>

        <section className={own.location}>
          <div className={own.addresses}>
            <h2 className={own.heading}>{several ? t('branches') : t('address')}</h2>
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
            {open && (
              <Link
                className={styles.link}
                href={`/places/${place.slug}/branches/new?city=${city.countryCode}/${city.slug}`}
              >
                {t('addBranch')}
              </Link>
            )}
          </div>
          <div className={own.map}>
            <MapView
              label={t('map', { place: name.text })}
              center={branches[0]!}
              zoom={several ? 13 : 16}
              points={branches.map(({ lat, lng }) => ({ lat, lng }))}
            />
          </div>
        </section>

        <section className={own.section}>
          <h2 className={own.heading}>{t('reviews')}</h2>
          <p className={styles.hint}>{t('reviewsHelp')}</p>
          <LogFeed
            key={`${place.slug} ${cursor ?? ''}`}
            first={logs}
            source={{ type: 'place', place: place.slug }}
            path={`${base}/${place.slug}`}
            empty={t('noReviews')}
          />
        </section>
      </div>
    </main>
  );
}
