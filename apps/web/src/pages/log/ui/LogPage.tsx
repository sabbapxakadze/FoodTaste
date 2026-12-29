import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { getPublicLog } from '../../../shared/api/server';
import { isUuid } from '../../../shared/lib/slug';
import { localName } from '../../../shared/lib/names';
import { publicMetadata } from '../../../shared/metadata';
import { LogView } from './LogView';

interface Props {
  params: Promise<{ id: string }>;
}

async function read({ params }: Props) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  // Nothing here for a private or hidden log: the browser then asks as the signed-in person.
  return { id, log: await getPublicLog(id) };
}

export async function generateMetadata(props: Props) {
  const { id, log } = await read(props);
  const t = await getTranslations('LogPage');
  if (!log) {
    return publicMetadata({
      path: `/logs/${id}`,
      title: t('title'),
      description: t('title'),
      index: false,
    });
  }
  const locale = await getLocale();
  const values = {
    target: localName(log.dish ?? log.place, locale).text,
    name: log.author.displayName,
    rating: log.rating,
  };
  return publicMetadata({
    path: `/logs/${id}`,
    title: t('metaTitle', values),
    description: t('description', values),
  });
}

export async function LogPage(props: Props) {
  const { id, log } = await read(props);
  return <LogView key={id} id={id} shown={log} />;
}
