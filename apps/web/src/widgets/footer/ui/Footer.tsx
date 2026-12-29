import { useTranslations } from 'next-intl';
import { OSM_COPYRIGHT_URL, OSM_CREDIT } from '../../../shared/config';
import { Link } from '../../../shared/i18n';
import styles from './Footer.module.css';

/** On every page, so that every page with places or a map carries the credit (docs/adr/0007). */
export function Footer() {
  const t = useTranslations('Footer');
  return (
    <footer className={styles.footer}>
      <a className={styles.link} href={OSM_COPYRIGHT_URL} lang="en">
        {OSM_CREDIT}
      </a>
      <Link className={styles.link} href="/data-licence">
        {t('dataLicence')}
      </Link>
    </footer>
  );
}
