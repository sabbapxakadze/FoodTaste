import { Inject, Injectable } from '@nestjs/common';
import { createRemoteJWKSet, customFetch, jwtVerify } from 'jose';
import { z } from 'zod';
import { CONFIG, type Config } from '../../infra/config.js';

/** Every call to Google goes through this, so that tests can stand in for Google. */
export const GOOGLE_FETCH = Symbol('GOOGLE_FETCH');

// From https://accounts.google.com/.well-known/openid-configuration
export const GOOGLE_AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const KEYS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

const tokenResponse = z.object({ id_token: z.string() });
const claims = z.object({
  sub: z.string().min(1).max(255),
  email: z.string().toLowerCase().pipe(z.email().max(254)),
  email_verified: z.literal(true),
  nonce: z.string(),
  hd: z.string().min(1).optional(),
});

@Injectable()
export class GoogleClient {
  private readonly keys;

  constructor(
    @Inject(CONFIG) private readonly config: Config,
    @Inject(GOOGLE_FETCH) private readonly fetchGoogle: typeof fetch,
  ) {
    // Fetched when first needed, then cached.
    this.keys = createRemoteJWKSet(new URL(KEYS_URL), { [customFetch]: fetchGoogle });
  }

  /** Swaps the code for an ID token and returns who it names. Throws if anything is wrong. */
  async identify(code: string, verifier: string, nonce: string, redirectUri: string) {
    const response = await this.fetchGoogle(TOKEN_URL, {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        code_verifier: verifier,
        client_id: this.config.GOOGLE_CLIENT_ID!,
        client_secret: this.config.GOOGLE_CLIENT_SECRET!,
        redirect_uri: redirectUri,
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error('Google refused the code');
    const { id_token } = tokenResponse.parse(await response.json());

    const { payload } = await jwtVerify(id_token, this.keys, {
      algorithms: ['RS256'],
      issuer: ISSUERS,
      audience: this.config.GOOGLE_CLIENT_ID!,
      requiredClaims: ['sub', 'exp', 'iat', 'nonce'],
    });
    const identity = claims.parse(payload);
    if (identity.nonce !== nonce) throw new Error('The ID token is for another sign-in');
    // Google runs the mailbox only for Gmail and Workspace (`hd`). Another address may have
    // changed hands since Google checked it.
    // https://developers.google.com/identity/gsi/web/guides/verify-google-id-token
    const runsMailbox = identity.email.endsWith('@gmail.com') || identity.hd !== undefined;
    return { googleId: identity.sub, email: identity.email, runsMailbox };
  }
}
