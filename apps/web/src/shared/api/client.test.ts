import { ApiError, createApiClient } from '@foodtaste/api-client';
import { afterEach, describe, expect, it, vi } from 'vitest';

const me = {
  id: '01920000-0000-7000-8000-000000000000',
  email: 'a@example.com',
  username: 'nino',
  displayName: 'Nino',
  locale: 'ka',
  isPrivate: false,
  role: 'user',
  bio: '',
  hasPassword: true,
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const failure = (status: number, code: string) => json(status, { code, message: '', requestId: 'r' });

/** A pretend API: access token number N is good until `expire()` is called. */
function fakeApi() {
  const state = { issued: 0, valid: '', cookie: true, calls: [] as string[] };
  const issue = () => {
    state.valid = `token-${++state.issued}`;
    return json(200, { accessToken: state.valid, expiresIn: 900 });
  };
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const path = url.replace('/api/v1', '');
    state.calls.push(path);
    const sent = (init.headers as Record<string, string>).authorization;
    if (path === '/auth/refresh') return state.cookie ? issue() : failure(401, 'unauthorized');
    if (path === '/auth/login') return issue();
    if (path === '/auth/logout') return new Response(null, { status: 204 });
    if (sent !== `Bearer ${state.valid}`) return failure(401, 'unauthorized');
    if (path === '/auth/password/change') return failure(401, 'invalid_credentials');
    return json(200, me);
  });
  return {
    state,
    expire: () => (state.valid = 'expired'),
    count: (path: string) => state.calls.filter((call) => call === path).length,
  };
}

afterEach(() => vi.unstubAllGlobals());

describe('api client sign-in', () => {
  it('restores the session once for requests made at the same time', async () => {
    const api = fakeApi();
    const client = createApiClient();
    await Promise.all([client.getMe(), client.getMe(), client.getMe()]);
    expect(api.count('/auth/refresh')).toBe(1);
  });

  it('refreshes once and retries when the access token has expired', async () => {
    const api = fakeApi();
    const client = createApiClient();
    await client.login({ email: 'a@example.com', password: 'x' });
    api.expire();
    await expect(Promise.all([client.getMe(), client.getMe()])).resolves.toHaveLength(2);
    expect(api.count('/auth/refresh')).toBe(1);
  });

  it('ends the session when the refresh is refused', async () => {
    const api = fakeApi();
    const client = createApiClient();
    const ended = vi.fn();
    client.onSessionEnd(ended);
    await client.login({ email: 'a@example.com', password: 'x' });
    api.expire();
    api.state.cookie = false;
    await expect(client.getMe()).rejects.toMatchObject({ code: 'unauthorized' });
    expect(ended).toHaveBeenCalledOnce();
  });

  it('does not refresh for a wrong password', async () => {
    const api = fakeApi();
    const client = createApiClient();
    await client.login({ email: 'a@example.com', password: 'x' });
    await expect(
      client.changePassword({ currentPassword: 'no', newPassword: 'x' }),
    ).rejects.toMatchObject({ code: 'invalid_credentials' });
    expect(api.count('/auth/refresh')).toBe(0);
  });

  it('keeps the access token out of browser storage and cookies', async () => {
    fakeApi();
    const touched = vi.fn();
    vi.stubGlobal('localStorage', { setItem: touched });
    vi.stubGlobal('sessionStorage', { setItem: touched });
    vi.stubGlobal('document', Object.defineProperty({}, 'cookie', { set: touched }));
    await createApiClient().login({ email: 'a@example.com', password: 'x' });
    expect(touched).not.toHaveBeenCalled();
  });

  it('gives field reasons and a code when there is no answer', async () => {
    const details = [{ field: 'username', code: 'taken' }];
    vi.stubGlobal('fetch', async () =>
      json(409, { code: 'conflict', message: '', requestId: 'r', details }),
    );
    const client = createApiClient();
    await expect(client.register({ email: 'a@example.com', locale: 'ka' })).rejects.toMatchObject({
      code: 'conflict',
      details,
    });
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('offline');
    });
    await expect(client.register({ email: 'a@example.com', locale: 'ka' })).rejects.toEqual(
      new ApiError('network_error', 0),
    );
  });
});

describe('api client places', () => {
  const answer = (body: unknown) => {
    const fetched = vi.fn(async (url: string) => json(url.includes('/auth/') ? 200 : 201, body));
    vi.stubGlobal('fetch', fetched);
    return fetched;
  };

  it('leaves unset filters out and escapes what was typed', async () => {
    const fetched = answer({ data: [], nextCursor: null });
    const client = createApiClient('http://api');
    await client.getPlaces({ country: 'ge', city: 'kutaisi', category: undefined, cursor: 'a&b' });
    expect(fetched.mock.calls[0]?.[0]).toBe('http://api/api/v1/places?country=ge&city=kutaisi&cursor=a%26b');
  });

  it('refuses an answer that does not match the contract', async () => {
    answer({ data: [{ slug: 'x' }] });
    await expect(createApiClient().getCities()).rejects.toThrow();
  });

  it('adds with the access token and returns the new address part', async () => {
    const fetched = answer({ accessToken: 't', slug: 'cafe-one' });
    const created = createApiClient().createDish('cafe-one', { nameEn: 'Tea', category: 'drink' });
    await expect(created).resolves.toEqual({ slug: 'cafe-one' });
    expect(fetched.mock.calls.map((call) => call[0])).toEqual([
      '/api/v1/auth/refresh',
      '/api/v1/places/cafe-one/dishes',
    ]);
  });
});
