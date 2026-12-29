import '@foodtaste/tokens/tokens.css';
import '../styles/globals.css';

import { NextIntlClientProvider } from 'next-intl';
import { getLocale } from 'next-intl/server';
import { Noto_Sans_Georgian } from 'next/font/google';
import type { ReactNode } from 'react';
import { routing } from '../../shared/config';

// Downloaded at build time and served by us. Covers Georgian and Latin letters.
const font = Noto_Sans_Georgian({ subsets: ['georgian', 'latin'], variable: '--font-sans' });

export const metadata = { title: 'FoodTaste' };

// Builds /ka and /en ahead of time.
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();

  return (
    <html lang={locale} className={font.variable}>
      <body>
        {/* Hands the language and texts to client components. */}
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
