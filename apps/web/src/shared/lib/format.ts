/** "14.50" and "GEL" -> "14,50 ₾" or "GEL 14.50". */
export function formatPrice(price: string, currency: string, locale: string) {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(Number(price));
}

export function formatDate(iso: string, locale: string) {
  // Georgia's time zone for now; a second country needs the zone from its data.
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'Asia/Tbilisi' }).format(
    new Date(iso),
  );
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
