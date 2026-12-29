// What a person typed, turned into what the request schemas expect.

/** An empty field is left out rather than sent as "". */
export function optionalText(value: unknown) {
  const text = typeof value === 'string' ? value.trim() : '';
  return text === '' ? undefined : text;
}

/** Accepts a decimal comma. Anything that is not a number stays text, so the schema refuses it. */
export function optionalNumber(value: unknown) {
  const text = optionalText(value)?.replace(',', '.');
  if (text === undefined) return undefined;
  return Number.isFinite(Number(text)) ? Number(text) : text;
}

export const optionalPrice = (value: unknown) => optionalText(value)?.replace(',', '.');

/** The only addresses that may be asked for after signing in. */
const AFTER_SIGN_IN = [
  // Adding a place, a branch or a dish.
  /^\/places\/(new|[a-z0-9-]+\/(branches|dishes)\/new)(\?city=[a-z0-9/-]+)?$/,
  /^\/places\/[a-z0-9-]+\/dishes\/new\?from=log$/,
  // Rating, and one's own log.
  /^\/log\/new\?place=[a-z0-9-]+(&dish=[a-z0-9-]+)?$/,
  /^\/logs\/[0-9a-f-]{36}(\/edit)?$/,
];

/**
 * Where to go after signing in. Only the pages above may be asked for, so that a crafted link
 * cannot send anyone elsewhere.
 */
export function safeNext(next: string | null | undefined) {
  return next && AFTER_SIGN_IN.some((allowed) => allowed.test(next)) ? next : undefined;
}
