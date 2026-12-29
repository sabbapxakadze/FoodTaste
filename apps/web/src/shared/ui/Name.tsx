import { useLocale } from 'next-intl';
import { localName } from '../lib/names';

/** A name in the page's language, marked when only the other one exists. */
export function Name({ of }: { of: { nameKa: string | null; nameEn: string | null } }) {
  const locale = useLocale();
  const { text, lang } = localName(of, locale);
  return lang === locale ? <>{text}</> : <span lang={lang}>{text}</span>;
}
