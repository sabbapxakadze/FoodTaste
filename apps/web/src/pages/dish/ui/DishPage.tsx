import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { getDish, getPlaceInCity, orNotFound, serverApi } from '../../../shared/api/server';
import { Link } from '../../../shared/i18n';
import { formatDate, formatPrice } from '../../../shared/lib';
import { localAddress, localName } from '../../../shared/lib/names';
import { publicMetadata } from '../../../shared/metadata';
import { api } from '../../../shared/api';
import { Name, styles } from '../../../shared/ui';
import { LogFeed } from '../../../widgets/log-feed';
import own from './DishPage.module.css';
import { ScoreSpread } from './ScoreSpread';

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
  const [scores, summary, logs] = await Promise.all([
    orNotFound(serverApi.getPlaceScores(place.slug)),
    orNotFound(serverApi.getDishSummary(place.slug, dish.slug)),
    orNotFound(serverApi.getDishLogs(place.slug, dish.slug, cursor)),
  ]);

  const format = await getFormatter();
  const score = scores.dishes.find((entry) => entry.slug === dish.slug)?.score;
  const photos = logs.data.flatMap((log) =>
    log.photos.map((photo) => ({ ...photo, by: log.author.displayName })),
  );
  const [lead, ...more] = photos;
  const name = localName(dish, locale);
  // The other language under the name, when the dish has both.
  const other = localName(dish, locale === 'ka' ? 'en' : 'ka');

  return (
    <main className={own.page}>
      <div className={lead ? own.hero : own.heroEmpty}>
        {lead && (
          <img
            className={own.photo}
            src={api.photoUrl(lead.url)}
            width={lead.width}
            height={lead.height}
            alt={t('photoBy', { name: lead.by })}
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
              {tPlace(`dishCategory.${dish.category}`)} {t('atPlace')}{' '}
              <Link className={own.placeLink} href={`/${city.countryCode}/${city.slug}/${place.slug}`}>
                <Name of={place} />
              </Link>
              , <Name of={city} />
            </p>
          </div>
          <p className={own.score}>
            {score && score.average !== null ? (
              <>
                <strong className={own.number}>
                  {format.number(score.average, {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  })}
                </strong>
                <span className={own.count}>{t('outOf', { count: score.raters })}</span>
              </>
            ) : (
              <span className={own.count}>{t('tooFew', { count: score?.raters ?? 0 })}</span>
            )}
          </p>
        </div>
      </div>

      <div className={own.body}>
      {!lead && <p className={styles.hint}>{t('noPhoto')}</p>}
      {dish.status === 'closed' && <p className={styles.alert}>{t('unavailable')}</p>}

      <div className={own.verdict}>
        <div className={own.block}>
          <h2 className={own.label}>{t('latestPrice')}</h2>
          <p className={own.value}>{price(dish.lastPrice, dish.lastPriceAt)}</p>
          <Link className={own.rate} href={`/log/new?place=${place.slug}&dish=${dish.slug}`}>
            {t('rate')}
          </Link>
        </div>
        <div className={own.block}>
          <h2 className={own.label}>{t('worth')}</h2>
          {summary.worthAnswered > 0 ? (
            <>
              <p className={own.value}>
                {t('worthShare', { yes: summary.worthYes, total: summary.worthAnswered })}
              </p>
              <meter className={own.meter} max={summary.worthAnswered} value={summary.worthYes} />
            </>
          ) : (
            <p className={styles.hint}>{t('worthNone')}</p>
          )}
        </div>
        <div className={own.block}>
          <h2 className={own.label}>{t('spread')}</h2>
          {summary.spread ? (
            <ScoreSpread
              spread={summary.spread}
              label={(value, count) => t('spreadBar', { score: value, count })}
            />
          ) : (
            <p className={styles.hint}>{t('spreadHidden')}</p>
          )}
        </div>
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
                  alt={t('photoBy', { name: photo.by })}
                />
              </a>
            </li>
          ))}
        </ul>
      )}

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

      <section className={own.reviews}>
        <h2 className={own.heading}>{t('reviews')}</h2>
        <LogFeed
          key={`${place.slug} ${dish.slug} ${cursor ?? ''}`}
          first={logs}
          source={{ type: 'dish', place: place.slug, dish: dish.slug }}
          path={`/${city.countryCode}/${city.slug}/${place.slug}/${dish.slug}`}
          empty={t('noReviews')}
        />
      </section>
      </div>
    </main>
  );
}
