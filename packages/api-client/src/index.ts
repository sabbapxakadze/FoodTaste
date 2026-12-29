import {
  cityListSchema,
  dishDetailSchema,
  errorResponseSchema,
  healthResponseSchema,
  meResponseSchema,
  nearbyResponseSchema,
  placeDetailSchema,
  placeListSchema,
  searchResponseSchema,
  similarResponseSchema,
  type ChangePasswordRequest,
  type CompleteRegistrationRequest,
  type CreateBranchRequest,
  type CreateDishRequest,
  type CreatePlaceRequest,
  type CreatedResponse,
  type DeleteAccountRequest,
  type ForgotPasswordRequest,
  type GoogleCompleteRequest,
  type HealthResponse,
  type LoginRequest,
  type MeResponse,
  type PlaceCategory,
  type ProvidersResponse,
  type RegisterRequest,
  type ResetPasswordRequest,
  type TokenResponse,
  type UpdateMeRequest,
} from '@foodtaste/contracts';
import { ApiError } from './error.js';

export { ApiError, type ApiErrorCode } from './error.js';

export type ApiClient = ReturnType<typeof createApiClient>;

/** "?a=1&b=2" from the values that are set, or nothing. */
function query(params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

const part = encodeURIComponent;

/**
 * `baseUrl` is empty on the web (same address) and the API's address on phones.
 *
 * Signing in works the web way: the refresh token stays in an HttpOnly cookie that scripts cannot
 * read, and the access token lives only in this object's memory. Phones will need their own way of
 * keeping the refresh token when the app is built.
 */
export function createApiClient(baseUrl = '') {
  let accessToken: string | undefined;
  let refreshing: Promise<boolean> | undefined;
  const sessionEndListeners = new Set<() => void>();

  async function send(method: string, path: string, body?: unknown, token?: string) {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (token) headers.authorization = `Bearer ${token}`;

    let response: Response;
    try {
      response = await fetch(`${baseUrl}/api/v1${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        cache: 'no-store',
      });
    } catch {
      throw new ApiError('network_error', 0);
    }
    if (response.ok) return response;

    const parsed = errorResponseSchema.safeParse(await response.json().catch(() => undefined));
    if (!parsed.success) throw new ApiError('internal_error', response.status);
    const { code, details, requestId } = parsed.data;
    throw new ApiError(code, response.status, details, requestId);
  }

  function endSession() {
    if (!accessToken) return;
    accessToken = undefined;
    for (const listener of sessionEndListeners) listener();
  }

  /** The contracts have a type but no schema for this answer, so it is checked by hand. */
  async function keepToken(response: Response) {
    const body = (await response.json().catch(() => undefined)) as Partial<TokenResponse> | undefined;
    if (typeof body?.accessToken !== 'string') throw new ApiError('internal_error', response.status);
    accessToken = body.accessToken;
  }

  /**
   * Trades the cookie for a new access token. False means nobody is signed in. Everyone who asks
   * while a request is under way shares it, because each refresh token works only once.
   */
  function refresh(): Promise<boolean> {
    refreshing ??= (async () => {
      try {
        await keepToken(await send('POST', '/auth/refresh', {}));
        return true;
      } catch (error) {
        if (!(error instanceof ApiError) || error.code !== 'unauthorized') throw error;
        endSession();
        return false;
      }
    })().finally(() => {
      refreshing = undefined;
    });
    return refreshing;
  }

  /** Waits out a refresh, so that its answer cannot undo a sign-in or sign-out that follows. */
  async function afterRefresh() {
    await refreshing?.catch(() => undefined);
  }

  /** For signed-in routes: gets a token if needed, and on 401 refreshes once and tries again. */
  async function authorized(method: string, path: string, body?: unknown) {
    if (!accessToken && !(await refresh())) throw new ApiError('unauthorized', 401);
    const used = accessToken;
    try {
      return await send(method, path, body, used);
    } catch (error) {
      // `invalid_credentials` is also 401: a wrong password, which refreshing cannot help.
      if (!(error instanceof ApiError) || error.code !== 'unauthorized') throw error;
      // Another request may already have brought a new token.
      if (accessToken === used && !(await refresh())) throw error;
      if (!accessToken) throw error;
      return send(method, path, body, accessToken);
    }
  }

  async function logout() {
    await afterRefresh();
    await send('POST', '/auth/logout', {});
    endSession();
  }

  /** A public read, checked against its schema. */
  async function read<T>(schema: { parse: (value: unknown) => T }, path: string) {
    const response = await send('GET', path);
    return schema.parse(await response.json());
  }

  /** The contracts have a type but no schema for this answer, so it is checked by hand. */
  async function add(path: string, body: unknown): Promise<CreatedResponse> {
    const response = await authorized('POST', path, body);
    const answer = (await response.json().catch(() => undefined)) as
      | Partial<CreatedResponse>
      | undefined;
    if (typeof answer?.slug !== 'string') throw new ApiError('internal_error', response.status);
    return { slug: answer.slug };
  }

  const me = async (response: Response): Promise<MeResponse> =>
    meResponseSchema.parse(await response.json());

  return {
    async getHealth(): Promise<HealthResponse> {
      // 503 also carries a health body, so the status is not checked before parsing.
      const response = await fetch(`${baseUrl}/api/v1/health`, { cache: 'no-store' });
      return healthResponseSchema.parse(await response.json());
    },

    getCities: () => read(cityListSchema, '/geo/cities'),

    getPlaces: (input: {
      country: string;
      city: string;
      category?: PlaceCategory;
      cursor?: string;
    }) => read(placeListSchema, `/places${query(input)}`),

    /** The position is sent to find places; it is not kept here. */
    getNearby: (input: { lat: number; lng: number }) =>
      read(nearbyResponseSchema, `/places/nearby${query(input)}`),

    getSimilarPlaces: (input: { name: string; country: string; city: string }) =>
      read(similarResponseSchema, `/places/similar${query(input)}`),

    getPlace: (slug: string) => read(placeDetailSchema, `/places/${part(slug)}`),

    getDish: (slug: string, dishSlug: string) =>
      read(dishDetailSchema, `/places/${part(slug)}/dishes/${part(dishSlug)}`),

    getSimilarDishes: (slug: string, name: string) =>
      read(similarResponseSchema, `/places/${part(slug)}/similar-dishes${query({ name })}`),

    search: (input: { q: string; country?: string; city?: string; category?: PlaceCategory }) =>
      read(searchResponseSchema, `/search${query(input)}`),

    createPlace: (input: CreatePlaceRequest) => add('/places', input),

    createBranch: (slug: string, input: CreateBranchRequest) =>
      add(`/places/${part(slug)}/branches`, input),

    createDish: (slug: string, input: CreateDishRequest) =>
      add(`/places/${part(slug)}/dishes`, input),

    /** A file to download, not to fetch. */
    placesDataUrl: () => `${baseUrl}/api/v1/data/places.json`,

    /** Called when the sign-in turns out to be over, or is ended here. */
    onSessionEnd(listener: () => void) {
      sessionEndListeners.add(listener);
      return () => {
        sessionEndListeners.delete(listener);
      };
    },

    refresh,
    logout,

    async register(input: RegisterRequest): Promise<void> {
      await send('POST', '/auth/register', input);
    },

    async completeRegistration(input: CompleteRegistrationRequest): Promise<void> {
      await send('POST', '/auth/register/complete', input);
    },

    async login(input: Omit<LoginRequest, 'client'>): Promise<void> {
      await afterRefresh();
      await keepToken(await send('POST', '/auth/login', { ...input, client: 'web' }));
    },

    async forgotPassword(input: ForgotPasswordRequest): Promise<void> {
      await send('POST', '/auth/password/forgot', input);
    },

    async resetPassword(input: ResetPasswordRequest): Promise<void> {
      await send('POST', '/auth/password/reset', input);
    },

    async changePassword(input: ChangePasswordRequest): Promise<void> {
      await authorized('POST', '/auth/password/change', input);
    },

    async getMe(): Promise<MeResponse> {
      return me(await authorized('GET', '/me'));
    },

    async updateMe(input: UpdateMeRequest): Promise<MeResponse> {
      return me(await authorized('PATCH', '/me', input));
    },

    async deleteAccount(input: DeleteAccountRequest): Promise<void> {
      await authorized('POST', '/auth/account/delete', input);
      // The account is gone either way; this only clears the cookie.
      await logout().catch(() => undefined);
      endSession();
    },

    async getProviders(): Promise<ProvidersResponse> {
      const response = await send('GET', '/auth/providers');
      const body = (await response.json().catch(() => undefined)) as
        | Partial<ProvidersResponse>
        | undefined;
      return { google: body?.google === true };
    },

    /** An address to open as a whole page, not to fetch: Google answers with its own screens. */
    googleStartUrl(locale: 'ka' | 'en') {
      return `${baseUrl}/api/v1/auth/google/start?locale=${locale}`;
    },

    async completeGoogle(input: GoogleCompleteRequest): Promise<void> {
      await afterRefresh();
      await keepToken(await send('POST', '/auth/google/complete', input));
    },
  };
}
