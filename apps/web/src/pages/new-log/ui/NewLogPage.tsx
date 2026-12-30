import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { getCities, getPlace } from '../../../shared/api/server';
import { localName } from '../../../shared/lib/names';
import { publicMetadata } from '../../../shared/metadata';
import { Page } from '../../../shared/ui';
import { NewLogForm } from './NewLogForm';

interface Props {
  searchParams: Promise<{ place?: string | string[]; dish?: string | string[] }>;
}

async function read({ searchParams }: Props) {
  const { place, dish } = await searchParams;
  if (typeof place !== 'string') notFound();
  return { place: await getPlace(place), dish: typeof dish === 'string' ? dish : undefined };
}

export async function generateMetadata(props: Props) {
  const { place } = await read(props);
  const t = await getTranslations('NewLog');
  const title = t('title', { place: localName(place, await getLocale()).text });
  return publicMetadata({ path: '/log/new', title, description: title, index: false });
}

export async function NewLogPage(props: Props) {
  const { place, dish } = await read(props);
  const t = await getTranslations('NewLog');
  const cities = await getCities();
  const branches = place.branches.map((branch) => ({
    ...branch,
    currency: cities.find(
      (city) => city.countryCode === branch.countryCode && city.slug === branch.citySlug,
    )?.currency,
  }));
  // A dish that is not on this place's list is ignored.
  const chosen = place.dishes.find((found) => found.slug === dish)?.slug;

  return (
    <Page wide title={t('title', { place: localName(place, await getLocale()).text })}>
      <NewLogForm
        // A new form for another place or dish, not the old one with its typed values.
        key={`${place.slug} ${chosen ?? ''}`}
        place={place.slug}
        closed={place.status === 'closed'}
        branches={branches}
        dishes={place.dishes}
        dish={chosen}
      />
    </Page>
  );
}
