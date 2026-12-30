import type { City, Highlights, Log } from '@foodtaste/contracts';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { HighlightCard } from '../../../entities/place';
import { api } from '../../../shared/api';
import { getCities, getHighlights } from '../../../shared/api/server';
import { Link } from '../../../shared/i18n';
import { formatDate } from '../../../shared/lib';
import { localName } from '../../../shared/lib/names';
import { publicMetadata } from '../../../shared/metadata';
import { CardGrid, Name, styles } from '../../../shared/ui';
import { SearchForm } from '../../../widgets/search-form';
import own from './HomePage.module.css';

export async function generateMetadata() {
  const t = await getTranslations('HomePage');
  return publicMetadata({ path: '', description: t('description') });
}

type Dish = Highlights['topDishes'][number];
type Pictured = Dish & { photo: NonNullable<Dish['photo']> };

/** A dish as a large picture with its score standing on it. */
function Plate({ entry, first }: { entry: Pictured; first: boolean }) {
  const t = useTranslations('HomePage');
  const format = useFormatter();
  const locale = useLocale();
  const name = localName(entry.dish, locale);
  const { average, raters } = entry.score;

  return (
    <li className={own.plate}>
      <Link
        className={own.plateLink}
        href={`/${entry.countryCode}/${entry.citySlug}/${entry.place.slug}/${entry.dish.slug}`}
      >
        <img
          className={own.photo}
          src={api.photoUrl(entry.photo.url)}
          width={entry.photo.width}
          height={entry.photo.height}
          // The first picture is what the page is waiting for; the rest can follow.
          loading={first ? 'eager' : 'lazy'}
          alt=""
        />
        <span className={own.caption}>
          <span className={own.captionWords}>
            <span className={own.dish} lang={name.lang}>
              {name.text}
            </span>
            <span className={own.at}>
              <Name of={entry.place} />
            </span>
            {average !== null && (
              <span className={own.at} aria-hidden="true">
                {t('ratingCount', { count: raters })}
              </span>
            )}
          </span>
          {average !== null && (
            <span className={own.big}>
              {format.number(average, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
              <span className={own.spoken}> {t('outOfRatings', { count: raters })}</span>
            </span>
          )}
        </span>
      </Link>
    </li>
  );
}

/** A recent log: what was eaten, what was said, and the score. */
function Review({ log }: { log: Log }) {
  const t = useTranslations('HomePage');
  const locale = useLocale();
  const photo = log.photos[0];
  const base = `/${log.countryCode}/${log.citySlug}/${log.place.slug}`;

  return (
    <li className={own.review}>
      {photo && (
        <img
          className={own.thumb}
          src={api.photoUrl(photo.url)}
          width={photo.width}
          height={photo.height}
          loading="lazy"
          alt={t('photoBy', { name: log.author.displayName })}
        />
      )}
      <div className={own.said}>
        <h3 className={own.subject}>
          <Link className={own.quietLink} href={log.dish ? `${base}/${log.dish.slug}` : base}>
            <Name of={log.dish ?? log.place} />
          </Link>
        </h3>
        {log.dish && (
          <p className={own.meta}>
            <Link className={own.quietLink} href={base}>
              <Name of={log.place} />
            </Link>
          </p>
        )}
        {log.review && <p className={own.quote}>{log.review}</p>}
        <p className={own.meta}>
          <Link className={own.quietLink} href={`/u/${log.author.username}`}>
            {log.author.displayName}
          </Link>
          , <time dateTime={log.visitedOn}>{formatDate(log.visitedOn, locale)}</time>
        </p>
      </div>
      <Link className={own.rating} href={`/logs/${log.id}`} aria-label={t('readLog', { score: log.rating })}>
        {log.rating}
      </Link>
    </li>
  );
}

function CityLinks({ cities }: { cities: City[] }) {
  const locale = useLocale();
  return (
    <ul className={own.cities}>
      {cities.map((city) => (
        <li key={`${city.countryCode}/${city.slug}`}>
          <Link className={own.city} href={`/${city.countryCode}/${city.slug}`}>
            <span className={own.cityName}>
              <Name of={city} />
            </span>
            <span className={own.meta}>
              {locale === 'ka' ? city.countryNameKa : city.countryNameEn}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export async function HomePage() {
  const t = await getTranslations('HomePage');
  const locale = await getLocale();
  const [cities, { topDishes, recent }] = await Promise.all([getCities(), getHighlights()]);

  const plates = topDishes.filter((entry): entry is Pictured => entry.photo !== null).slice(0, 3);
  const rest = topDishes.filter((entry) => !plates.includes(entry as Pictured)).slice(0, 8);
  const cityName = (entry: Dish) => {
    const city = cities.find(
      (c) => c.countryCode === entry.countryCode && c.slug === entry.citySlug,
    );
    return city ? localName(city, locale).text : undefined;
  };

  return (
    <main className={own.page}>
      <div className={plates.length > 0 ? own.hero : own.heroAlone}>
        <div className={own.intro}>
          <h1 className={own.headline}>{t('headline')}</h1>
          <p className={own.sub}>{t('sub')}</p>
          <SearchForm cities={cities} compact />
          {topDishes.length === 0 && <p className={styles.hint}>{t('noRatings')}</p>}
        </div>
        {plates.length > 0 && (
          <ul
            className={`${own.plates} ${[own.one, own.two, ''][plates.length - 1]}`}
            aria-label={t('topTitle')}
          >
            {plates.map((entry, index) => (
              <Plate
                key={`${entry.place.slug}/${entry.dish.slug}`}
                entry={entry}
                first={index === 0}
              />
            ))}
          </ul>
        )}
      </div>

      {rest.length > 0 && (
        <section className={own.section}>
          <h2 className={own.heading}>{plates.length > 0 ? t('moreTitle') : t('topTitle')}</h2>
          {[rest.filter((entry) => entry.photo), rest.filter((entry) => !entry.photo)].map(
            (group, index) =>
              group.length > 0 && (
                <CardGrid key={index}>
                  {group.map((entry) => (
                    <HighlightCard
                      key={`${entry.citySlug}/${entry.place.slug}/${entry.dish.slug}`}
                      entry={entry}
                      meta={cityName(entry)}
                    />
                  ))}
                </CardGrid>
              ),
          )}
        </section>
      )}

      {recent.length > 0 && (
        <section className={own.section}>
          <h2 className={own.heading}>{t('recentTitle')}</h2>
          <ul className={own.reviews}>
            {recent.slice(0, 6).map((log) => (
              <Review key={log.id} log={log} />
            ))}
          </ul>
        </section>
      )}

      <section className={own.section}>
        <h2 className={own.heading}>{t('cities')}</h2>
        {cities.length === 0 ? <p className={styles.empty}>{t('noCities')}</p> : <CityLinks cities={cities} />}
      </section>
    </main>
  );
}
