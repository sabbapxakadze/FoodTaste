import '@foodtaste/tokens/tokens.css';
import '../styles/globals.css';

import { NextIntlClientProvider } from 'next-intl';
import { getLocale } from 'next-intl/server';
import { Noto_Sans_Georgian, Noto_Serif_Georgian } from 'next/font/google';
import { connection } from 'next/server';
import { ViewTransition, type ReactNode } from 'react';
import { SessionProvider } from '../../entities/session';
import { routing } from '../../shared/config';
import { Footer } from '../../widgets/footer';
import { Header } from '../../widgets/header';

// Downloaded at build time and served by us. Covers Georgian and Latin letters.
const font = Noto_Sans_Georgian({ subsets: ['georgian', 'latin'], variable: '--font-sans' });
const display = Noto_Serif_Georgian({ subsets: ['georgian', 'latin'], variable: '--font-display' });

export const metadata = { title: { default: 'FoodTaste', template: '%s · FoodTaste' } };

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function RootLayout({ children }: { children: ReactNode }) {
  // Pages are built for each request: the script policy's nonce is new every time.
  await connection();
  const locale = await getLocale();

  return (
    <html lang={locale} className={`${font.variable} ${display.variable}`}>
      <body>
        {/* Hands the language and texts to client components. */}
        <NextIntlClientProvider>
          <SessionProvider>
            <Header />
            <ViewTransition default="page">{children}</ViewTransition>
            <Footer />
          </SessionProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
