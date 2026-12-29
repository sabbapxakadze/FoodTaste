import { getTranslations } from 'next-intl/server';
import { api } from '../../../shared/api';
import { OSM_COPYRIGHT_URL, OSM_CREDIT } from '../../../shared/config';
import { publicMetadata } from '../../../shared/metadata';
import { Page, styles } from '../../../shared/ui';

export async function generateMetadata() {
  const t = await getTranslations('DataLicence');
  return publicMetadata({ path: '/data-licence', title: t('title'), description: t('description') });
}

export async function DataLicencePage() {
  const t = await getTranslations('DataLicence');
  return (
    <Page title={t('title')}>
      <p>{t('source')}</p>
      <p>
        <a className={styles.link} href={OSM_COPYRIGHT_URL} lang="en">
          {OSM_CREDIT}
        </a>
      </p>
      <p>{t('licence')}</p>
      <p>
        <a
          className={styles.link}
          href="https://opendatacommons.org/licenses/odbl/1-0/"
          lang="en"
        >
          Open Database License (ODbL) 1.0
        </a>
      </p>
      <p>{t('scope')}</p>
      <a className={styles.button} href={api.placesDataUrl()} download="places.json">
        {t('download')}
      </a>
    </Page>
  );
}
