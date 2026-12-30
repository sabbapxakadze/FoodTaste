import { getTranslations } from 'next-intl/server';
import { api } from '../../../shared/api';
import { OSM_COPYRIGHT_URL, OSM_CREDIT } from '../../../shared/config';
import { publicMetadata } from '../../../shared/metadata';
import { Icon, Page, styles } from '../../../shared/ui';
import own from './DataLicencePage.module.css';

export async function generateMetadata() {
  const t = await getTranslations('DataLicence');
  return publicMetadata({ path: '/data-licence', title: t('title'), description: t('description') });
}

export async function DataLicencePage() {
  const t = await getTranslations('DataLicence');
  return (
    <Page title={t('title')} lead={t('description')} wide>
      <div className={own.layout}>
        <div className={own.text}>
          <section className={own.section}>
            <h2 className={own.heading}>{t('sourceTitle')}</h2>
            <p>{t('source')}</p>
            <p>
              <a className={styles.link} href={OSM_COPYRIGHT_URL} lang="en">
                {OSM_CREDIT}
              </a>
            </p>
          </section>
          <section className={own.section}>
            <h2 className={own.heading}>{t('licenceTitle')}</h2>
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
          </section>
          <section className={own.section}>
            <h2 className={own.heading}>{t('scopeTitle')}</h2>
            <p>{t('scope')}</p>
          </section>
        </div>
        <div className={own.download}>
          <a className={styles.button} href={api.placesDataUrl()} download="places.json">
            <Icon name="download" />
            {t('download')}
          </a>
        </div>
      </div>
    </Page>
  );
}
