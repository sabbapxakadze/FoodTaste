import { defineRouting } from 'next-intl/routing';

export const routing = defineRouting({
  locales: ['ka', 'en'],
  // Used when the browser asks for neither language.
  defaultLocale: 'ka',
});
