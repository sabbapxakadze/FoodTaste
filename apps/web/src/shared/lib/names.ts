type Names = { nameKa: string | null; nameEn: string | null };
type Addresses = { addressKa: string | null; addressEn: string | null };

/** The name in the page's language, else the other one. `lang` says which it turned out to be. */
export function localName({ nameKa, nameEn }: Names, locale: string) {
  const ka = { text: nameKa, lang: 'ka' };
  const en = { text: nameEn, lang: 'en' };
  const [first, second] = locale === 'ka' ? [ka, en] : [en, ka];
  const found = first.text ? first : second;
  return { text: found.text ?? '', lang: found.lang };
}

export const localAddress = ({ addressKa, addressEn }: Addresses, locale: string) =>
  localName({ nameKa: addressKa, nameEn: addressEn }, locale);
