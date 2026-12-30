import { getLocale, getTranslations } from 'next-intl/server';
import { getCities, getPlace } from '../../../shared/api/server';
import { localName } from '../../../shared/lib/names';
import { publicMetadata } from '../../../shared/metadata';
import { Page } from '../../../shared/ui';
import { AddBranchForm } from './AddBranchForm';

interface Props {
  params: Promise<{ place: string }>;
  searchParams: Promise<{ city?: string | string[] }>;
}

export async function generateMetadata({ params }: Props) {
  const place = await getPlace((await params).place);
  const t = await getTranslations('AddBranch');
  const title = t('title', { place: localName(place, await getLocale()).text });
  return publicMetadata({
    path: `/places/${place.slug}/branches/new`,
    title,
    description: title,
    index: false,
  });
}

export async function AddBranchPage({ params, searchParams }: Props) {
  const place = await getPlace((await params).place);
  const { city } = await searchParams;
  const t = await getTranslations('AddBranch');
  const cities = await getCities();

  return (
    <Page title={t('title', { place: localName(place, await getLocale()).text })} wide>
      <AddBranchForm
        place={place.slug}
        cities={cities}
        initial={typeof city === 'string' ? city : undefined}
      />
    </Page>
  );
}
