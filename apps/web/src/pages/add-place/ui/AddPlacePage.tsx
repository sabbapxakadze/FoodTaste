import { getTranslations } from 'next-intl/server';
import { getCities } from '../../../shared/api/server';
import { publicMetadata } from '../../../shared/metadata';
import { Page } from '../../../shared/ui';
import { AddPlaceForm } from './AddPlaceForm';

interface Props {
  searchParams: Promise<{ city?: string | string[] }>;
}

export async function generateMetadata() {
  const t = await getTranslations('AddPlace');
  return publicMetadata({
    path: '/places/new',
    title: t('title'),
    description: t('description'),
    index: false,
  });
}

export async function AddPlacePage({ searchParams }: Props) {
  const t = await getTranslations('AddPlace');
  const { city } = await searchParams;
  const cities = await getCities();

  return (
    <Page title={t('title')} lead={t('description')} wide>
      <AddPlaceForm cities={cities} initial={typeof city === 'string' ? city : undefined} />
    </Page>
  );
}
