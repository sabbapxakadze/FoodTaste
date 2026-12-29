import { jwtVerify, SignJWT } from 'jose';

export const ACCESS_TOKEN_SECONDS = 15 * 60;
const ISSUER = 'foodtaste-api';
const AUDIENCE = 'foodtaste';

const key = (secret: string) => new TextEncoder().encode(secret);

export function signAccessToken(secret: string, userId: string, sessionId: string) {
  return new SignJWT({ sid: sessionId })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TOKEN_SECONDS}s`)
    .sign(key(secret));
}

/** Throws unless the signature, algorithm, issuer, audience and expiry are all right. */
export async function verifyAccessToken(secret: string, token: string) {
  const { payload } = await jwtVerify(token, key(secret), {
    algorithms: ['HS256'],
    issuer: ISSUER,
    audience: AUDIENCE,
    requiredClaims: ['sub', 'exp', 'sid'],
  });
  return { userId: payload.sub!, sessionId: String(payload.sid) };
}
