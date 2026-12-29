// Server only: the title shown on the browser tab, and what search engines are told.
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { routing, siteUrl } from '../config';

type Title =
  | 'login'
  | 'register'
  | 'completeRegistration'
  | 'completeGoogle'
  | 'forgotPassword'
  | 'resetPassword'
  | 'account'
  | 'notFound';

export function pageMetadata(title: Title) {
  return async () => {
    const t = await getTranslations('Titles');
    return { title: t(title) };
  };
}

/** `path` is the address without the language, such as "/ge/kutaisi"; "" is the home page. */
export async function publicMetadata({
  path,
  title,
  description,
  index = true,
}: {
  path: string;
  title?: string;
  description: string;
  index?: boolean;
}): Promise<Metadata> {
  const locale = await getLocale();
  const address = (language: string) => `${siteUrl}/${language}${path}`;
  return {
    ...(title !== undefined && { title }),
    description,
    alternates: {
      canonical: address(locale),
      languages: {
        ...Object.fromEntries(routing.locales.map((language) => [language, address(language)])),
        'x-default': address(routing.defaultLocale),
      },
    },
    ...(!index && { robots: { index: false } }),
  };
}
