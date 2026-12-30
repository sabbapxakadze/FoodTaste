import { getTranslations } from 'next-intl/server';
import { publicMetadata } from '../../../shared/metadata';
import { Page } from '../../../shared/ui';
import { Nearby } from './Nearby';

export async function generateMetadata() {
  const t = await getTranslations('Nearby');
  return publicMetadata({ path: '/nearby', title: t('title'), description: t('description') });
}

export async function NearbyPage() {
  const t = await getTranslations('Nearby');
  return (
    <Page wide title={t('title')}>
      <Nearby />
    </Page>
  );
}
