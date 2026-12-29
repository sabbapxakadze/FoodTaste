import {
  errorResponseSchema,
  healthResponseSchema,
  meResponseSchema,
  type ChangePasswordRequest,
  type CompleteRegistrationRequest,
  type DeleteAccountRequest,
  type ForgotPasswordRequest,
  type GoogleCompleteRequest,
  type HealthResponse,
  type LoginRequest,
  type MeResponse,
  type ProvidersResponse,
  type RegisterRequest,
  type ResetPasswordRequest,
  type TokenResponse,
  type UpdateMeRequest,
} from '@foodtaste/contracts';
import { ApiError } from './error.js';

export { ApiError, type ApiErrorCode } from './error.js';

export type ApiClient = ReturnType<typeof createApiClient>;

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

  const me = async (response: Response): Promise<MeResponse> =>
    meResponseSchema.parse(await response.json());

  return {
    async getHealth(): Promise<HealthResponse> {
      // 503 also carries a health body, so the status is not checked before parsing.
      const response = await fetch(`${baseUrl}/api/v1/health`, { cache: 'no-store' });
      return healthResponseSchema.parse(await response.json());
    },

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
