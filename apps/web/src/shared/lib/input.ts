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

/**
 * Where to go after signing in. Only the adding pages may be asked for, so that a crafted link
 * cannot send anyone elsewhere.
 */
export function safeNext(next: string | null | undefined) {
  return next && /^\/places\/(new|[a-z0-9-]+\/(branches|dishes)\/new)(\?city=[a-z0-9/-]+)?$/.test(next)
    ? next
    : undefined;
}
