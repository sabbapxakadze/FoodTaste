import type { CookieOptions, Request, Response } from 'express';

const NAME = 'ft_refresh';
// Not readable by page scripts, sent over HTTPS only (browsers allow localhost), and only to auth routes.
const OPTIONS: CookieOptions = { httpOnly: true, secure: true, sameSite: 'lax', path: '/api/v1/auth' };

export function readCookie(request: Request, name: string): string | undefined {
  const pairs = (request.headers.cookie ?? '').split(';').map((pair) => pair.trim().split('='));
  return pairs.find(([found]) => found === name)?.[1];
}

export const readRefreshCookie = (request: Request) => readCookie(request, NAME);

export function setRefreshCookie(response: Response, token: string, maxAge: number) {
  response.cookie(NAME, token, { ...OPTIONS, maxAge });
}

export function clearRefreshCookie(response: Response) {
  response.clearCookie(NAME, OPTIONS);
}
