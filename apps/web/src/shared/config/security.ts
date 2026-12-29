import { TILE_ORIGIN } from './map';

/** Pages opened from a link that carries a secret after `#`: they tell no one where you came from. */
const TOKEN_PAGES = /^\/(ka|en)\/(reset-password|register\/complete|register\/google)\/?$/;

export const hidesReferrer = (pathname: string) => TOKEN_PAGES.test(pathname);

/**
 * Which scripts may run: only ours, marked with the number made for this one request.
 * Development needs `eval` (React's error details) and inline styles (live reload).
 */
export function contentSecurityPolicy(nonce: string, isDev: boolean) {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' ${isDev ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
    // Map pictures are the only thing loaded from another site. `blob:` shows a chosen photo
    // before it is uploaded.
    `img-src 'self' data: blob: ${TILE_ORIGIN}`,
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}
