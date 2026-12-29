import { toLatin } from './transliterate.js';

/** Control and invisible characters. The database refuses some of them, and none is searched for. */
const UNWRITABLE = /[\p{Cc}\p{Cf}]+/gu;

/** One spelling for comparing names: single spaces, lowercase. */
export const tidy = (text: string) =>
  text.replace(UNWRITABLE, ' ').replace(/\s+/g, ' ').trim().toLowerCase();

/**
 * The spellings to look for: as typed, in Latin letters, and with the informal "x" read as "kh"
 * ("xachapuri"). The typed form stays, for names that really have an x in them.
 */
export function searchTerms(query: string): string[] {
  const typed = tidy(query);
  const latin = toLatin(typed);
  return [...new Set([typed, latin, latin.replaceAll('x', 'kh')])].filter(Boolean);
}

/** For LIKE: the person's % and _ mean themselves. */
export const containing = (term: string) => `%${term.replace(/[\\%_]/g, '\\$&')}%`;
