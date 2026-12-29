/** The only shape an address part may have; anything else is not asked from the API. */
export const isSlug = (value: string) => /^[a-z0-9-]{1,100}$/.test(value);

export const isUsername = (value: string) => /^[a-z0-9_]{3,30}$/i.test(value);

export const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
