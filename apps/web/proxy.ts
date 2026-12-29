// Runs before a request reaches a page (Next.js 16's name for middleware).
// It sends addresses without a language, such as "/", to /ka or /en.
import createMiddleware from 'next-intl/middleware';
import { routing } from './src/shared/config';

export default createMiddleware(routing);

export const config = {
  // Skip /api (forwarded to the API), Next.js internals and files with a dot.
  matcher: '/((?!api(?:/|$)|_next|.*\\..*).*)',
};
