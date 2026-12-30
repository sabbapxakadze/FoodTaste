import { getTranslations } from 'next-intl/server';
import { getProfile, orNotFound, serverApi } from '../../../shared/api/server';
import { publicMetadata } from '../../../shared/metadata';
import { Page } from '../../../shared/ui';
import { ReportButton } from '../../../features/report';
import { LogFeed } from '../../../widgets/log-feed';
import { OwnDiary } from './OwnDiary';
import own from './DiaryPage.module.css';

interface Props {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ cursor?: string | string[] }>;
}

async function read({ params, searchParams }: Props) {
  const { cursor } = await searchParams;
  return {
    profile: await getProfile((await params).username),
    cursor: typeof cursor === 'string' ? cursor : undefined,
  };
}

export async function generateMetadata(props: Props) {
  const { profile, cursor } = await read(props);
  const t = await getTranslations('Diary');
  const values = { name: profile.displayName };
  const query = cursor ? `?${new URLSearchParams({ cursor })}` : '';
  return publicMetadata({
    path: `/u/${profile.username}${query}`,
    title: t('title', values),
    description: t('description', values),
    index: !profile.isPrivate,
  });
}

export async function DiaryPage(props: Props) {
  const { profile, cursor } = await read(props);
  const t = await getTranslations('Diary');
  const { username } = profile;
  const logs = profile.isPrivate
    ? undefined
    : await orNotFound(serverApi.getUserLogs(username, cursor));

  return (
    <Page wide title={t('title', { name: profile.displayName })}>
      <div className={own.layout}>
        <div className={own.profile}>
          <p className={own.handle}>@{username}</p>
          {profile.bio !== '' && <p className={own.bio}>{profile.bio}</p>}
          <p className={own.count}>{t('count', { count: profile.logCount })}</p>
          <ReportButton type="user" target={username} owner={username} />
        </div>

        <div className={own.logs}>
          <OwnDiary key={username} username={username}>
            {logs && (
              <LogFeed
                key={`${username} ${cursor ?? ''}`}
                first={logs}
                source={{ type: 'user', username }}
                path={`/u/${username}`}
                empty={t('empty')}
              />
            )}
          </OwnDiary>
        </div>
      </div>
    </Page>
  );
}
