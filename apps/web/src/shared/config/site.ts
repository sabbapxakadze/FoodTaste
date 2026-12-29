/** The web app's public address, for canonical and language links. The API reads the same setting. */
export const siteUrl = (process.env.WEB_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
