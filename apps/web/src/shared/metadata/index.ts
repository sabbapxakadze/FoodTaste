// Server only: the title shown on the browser tab.
import { getTranslations } from 'next-intl/server';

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
