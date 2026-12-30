import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { isUuid } from '../../../shared/lib/slug';
import { publicMetadata } from '../../../shared/metadata';
import { Page } from '../../../shared/ui';
import { EditLog } from './EditLog';

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const t = await getTranslations('EditLog');
  return publicMetadata({
    path: `/logs/${id}/edit`,
    title: t('title'),
    description: t('title'),
    index: false,
  });
}

export async function EditLogPage({ params }: Props) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const t = await getTranslations('EditLog');
  return (
    <Page wide title={t('title')}>
      <EditLog key={id} id={id} />
    </Page>
  );
}
