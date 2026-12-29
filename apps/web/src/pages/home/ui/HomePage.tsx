import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '../../../shared/i18n';
import { getCities } from '../../../shared/api/server';
import { publicMetadata } from '../../../shared/metadata';
import { Name, Page, styles } from '../../../shared/ui';
import { SearchForm } from '../../../widgets/search-form';

export async function generateMetadata() {
  const t = await getTranslations('HomePage');
  return publicMetadata({ path: '', description: t('description') });
}

export async function HomePage() {
  const t = await getTranslations('HomePage');
  const locale = await getLocale();
  const cities = await getCities();

  return (
    <Page title="FoodTaste">
      <p className={styles.hint}>{t('tagline')}</p>
      <SearchForm cities={cities} />
      <section className={styles.section}>
        <h2 className={styles.heading}>{t('cities')}</h2>
        {cities.length === 0 && <p>{t('noCities')}</p>}
        <ul className={styles.list}>
          {cities.map((city) => (
            <li key={`${city.countryCode}/${city.slug}`}>
              <Link className={styles.link} href={`/${city.countryCode}/${city.slug}`}>
                <Name of={city} />
              </Link>
              {', '}
              {locale === 'ka' ? city.countryNameKa : city.countryNameEn}
            </li>
          ))}
        </ul>
      </section>
    </Page>
  );
}
