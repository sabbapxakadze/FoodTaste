/** The only shape an address part may have; anything else is not asked from the API. */
export const isSlug = (value: string) => /^[a-z0-9-]{1,100}$/.test(value);
