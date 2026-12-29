import { ApiError } from '../../common/errors.js';

const EARLIEST = '2000-01-01';

/** Today's date (YYYY-MM-DD) where the city is. */
export const todayIn = (timeZone: string, now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);

export function requireVisitDate(visitedOn: string, timeZone: string) {
  // Both are YYYY-MM-DD, so comparing the text compares the dates.
  const code =
    visitedOn > todayIn(timeZone) ? 'in_future' : visitedOn < EARLIEST ? 'too_old' : undefined;
  if (code) throw new ApiError('validation_failed', [{ field: 'visitedOn', code }]);
}

/** When a price seen on that day was true. Noon keeps an earlier day on its date in any zone. */
export const priceMoment = (visitedOn: string, timeZone: string) =>
  visitedOn === todayIn(timeZone) ? new Date() : new Date(`${visitedOn}T12:00:00Z`);
