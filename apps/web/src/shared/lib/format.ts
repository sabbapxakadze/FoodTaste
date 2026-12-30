// Some browsers, Chrome among them, carry no Georgian data and quietly write English. The server
// does write Georgian, so the two would differ. Dates and prices in Georgian are built here.
const MONTHS_KA = 'იან თებ მარ აპრ მაი ივნ ივლ აგვ სექ ოქტ ნოე დეკ'.split(' ');

/** "14.50" and "GEL" -> "14,50 ₾" or "GEL 14.50". */
export function formatPrice(price: string, currency: string, locale: string) {
  if (locale === 'ka' && currency === 'GEL') {
    return `${Number(price).toFixed(2).replace('.', ',')}\u00a0₾`;
  }
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(Number(price));
}

export function formatDate(iso: string, locale: string) {
  // Georgia's time zone for now; a second country needs the zone from its data.
  const timeZone = 'Asia/Tbilisi';
  if (locale === 'ka') {
    const parts = new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      timeZone,
    }).formatToParts(new Date(iso));
    const part = (type: string) => parts.find((entry) => entry.type === type)!.value;
    return `${part('day')} ${MONTHS_KA[Number(part('month')) - 1]}. ${part('year')}`;
  }
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone }).format(new Date(iso));
}

/** Whole tens of metres below a kilometre, one decimal above it. */
export function formatDistance(meters: number, locale: string) {
  const near = meters < 995;
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: near ? 'meter' : 'kilometer',
    maximumFractionDigits: near ? 0 : 1,
  }).format(near ? Math.round(meters / 10) * 10 : meters / 1000);
}
