import { getLocale, getTranslations } from 'next-intl/server';
import { getCities, getPlace } from '../../../shared/api/server';
import { localName } from '../../../shared/lib/names';
import { publicMetadata } from '../../../shared/metadata';
import { Page } from '../../../shared/ui';
import { AddDishForm } from './AddDishForm';

interface Props {
  params: Promise<{ place: string }>;
  searchParams: Promise<{ city?: string | string[]; from?: string | string[] }>;
}

export async function generateMetadata({ params }: Props) {
  const place = await getPlace((await params).place);
  const t = await getTranslations('AddDish');
  const title = t('title', { place: localName(place, await getLocale()).text });
  return publicMetadata({
    path: `/places/${place.slug}/dishes/new`,
    title,
    description: title,
    index: false,
  });
}

export async function AddDishPage({ params, searchParams }: Props) {
  const place = await getPlace((await params).place);
  const { city, from } = await searchParams;
  const initial = typeof city === 'string' ? city : undefined;
  const t = await getTranslations('AddDish');
  const inCity = place.branches.filter((b) => `${b.countryCode}/${b.citySlug}` === initial);
  const branches = inCity.length > 0 ? inCity : place.branches;
  const cities = await getCities();
  const currency = cities.find(
    (c) => c.countryCode === branches[0]?.countryCode && c.slug === branches[0]?.citySlug,
  )?.currency;

  return (
    <Page title={t('title', { place: localName(place, await getLocale()).text })}>
      <AddDishForm
        place={place.slug}
        branches={branches}
        currency={currency}
        initial={initial}
        fromLog={from === 'log'}
      />
    </Page>
  );
}
