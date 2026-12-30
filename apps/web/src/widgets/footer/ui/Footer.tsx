import { useTranslations } from 'next-intl';
import { OSM_COPYRIGHT_URL, OSM_CREDIT } from '../../../shared/config';
import { Link } from '../../../shared/i18n';
import styles from './Footer.module.css';

/** On every page, so that every page with places or a map carries the credit (docs/adr/0007). */
export function Footer() {
  const t = useTranslations('Footer');
  const tHome = useTranslations('HomePage');
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div>
          <p className={styles.brand}>
            Food<span>Taste</span>
          </p>
          <p className={styles.tagline}>{tHome('tagline')}</p>
        </div>
        <ul className={styles.links}>
          <li>
            <Link className={styles.link} href="/data-licence">
              {t('dataLicence')}
            </Link>
          </li>
          <li>
            <a className={styles.link} href={OSM_COPYRIGHT_URL} lang="en">
              {OSM_CREDIT}
            </a>
          </li>
        </ul>
      </div>
    </footer>
  );
}
