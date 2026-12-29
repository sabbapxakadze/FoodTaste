// Runs before a request reaches a page (Next.js 16's name for middleware).
// It sends addresses without a language, such as "/", to /ka or /en, and sets the script policy.
import type { NextRequest } from 'next/server';
import createMiddleware from 'next-intl/middleware';
import { contentSecurityPolicy, hidesReferrer, routing } from './src/shared/config';

const addLanguage = createMiddleware(routing);

export default function proxy(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const policy = contentSecurityPolicy(nonce, process.env.NODE_ENV === 'development');
  // Next.js reads the nonce from the request and puts it on the scripts it renders.
  request.headers.set('Content-Security-Policy', policy);

  const response = addLanguage(request);
  response.headers.set('Content-Security-Policy', policy);
  if (hidesReferrer(request.nextUrl.pathname)) {
    response.headers.set('Referrer-Policy', 'no-referrer');
  }
  return response;
}

export const config = {
  // Skip /api (forwarded to the API), Next.js internals and files with a dot.
  matcher: '/((?!api(?:/|$)|_next|.*\\..*).*)',
};
