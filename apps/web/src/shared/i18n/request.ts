// Tells next-intl which language and texts a server render uses.
// next.config.ts points to this file, so nothing imports it.
import { hasLocale } from 'next-intl';
import { getRequestConfig } from 'next-intl/server';
import { notFound } from 'next/navigation';
import * as rootParams from 'next/root-params';
import { routing } from '../config';

export default getRequestConfig(async ({ locale }) => {
  if (!locale) {
    // The [locale] part of the address.
    const fromAddress = await rootParams.locale();
    if (!hasLocale(routing.locales, fromAddress)) notFound();
    locale = fromAddress;
  }

  return { locale, messages: (await import(`./messages/${locale}.json`)).default };
});
