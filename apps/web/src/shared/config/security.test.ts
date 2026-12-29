import { describe, expect, it } from 'vitest';
import { contentSecurityPolicy, hidesReferrer } from './security';

describe('script policy', () => {
  const scripts = (isDev: boolean) =>
    contentSecurityPolicy('abc', isDev)
      .split('; ')
      .find((part) => part.startsWith('script-src'));

  it('allows only our own scripts in production', () => {
    expect(scripts(false)).toBe("script-src 'self' 'nonce-abc' 'strict-dynamic'");
    expect(contentSecurityPolicy('abc', false)).not.toContain('unsafe-');
  });

  it('allows previews of chosen photos', () => {
    expect(contentSecurityPolicy('abc', false)).toMatch(/img-src [^;]*blob:/);
  });

  it('allows eval in development only', () => {
    expect(scripts(true)).toContain("'unsafe-eval'");
  });
});

describe('referrer', () => {
  it('is hidden on the pages opened with a token', () => {
    for (const path of ['/ka/reset-password', '/en/register/complete', '/ka/register/google/']) {
      expect(hidesReferrer(path)).toBe(true);
    }
    expect(hidesReferrer('/ka/login')).toBe(false);
  });
});
