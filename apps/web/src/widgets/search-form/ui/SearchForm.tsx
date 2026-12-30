import { placeCategorySchema, type City } from '@foodtaste/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { localName } from '../../../shared/lib/names';
import { SelectField, styles, TextField } from '../../../shared/ui';
import own from './SearchForm.module.css';

/** A plain form that opens the search page, so it also works before scripts run. */
export function SearchForm({
  cities,
  q,
  city,
  category,
  compact,
}: {
  cities: City[];
  q?: string;
  /** "ge/kutaisi" */
  city?: string;
  category?: string;
  /** Only the words to look for, for places where the filters would be in the way. */
  compact?: boolean;
}) {
  const t = useTranslations('Search');
  const tPlaces = useTranslations('Places');
  const locale = useLocale();

  return (
    <form
      action={`/${locale}/search`}
      method="get"
      role="search"
      className={compact ? own.compact : own.full}
    >
      <div className={own.query}>
        <TextField
          label={t('query')}
          name="q"
          type="search"
          defaultValue={q}
          minLength={2}
          maxLength={60}
          required
        />
      </div>
      {!compact && (
        <>
          <SelectField label={t('city')} name="city" defaultValue={city ?? ''}>
            <option value="">{t('allCities')}</option>
            {cities.map((c) => (
              <option key={`${c.countryCode}/${c.slug}`} value={`${c.countryCode}/${c.slug}`}>
                {localName(c, locale).text}
              </option>
            ))}
          </SelectField>
          <SelectField label={t('category')} name="category" defaultValue={category ?? ''}>
            <option value="">{tPlaces('allCategories')}</option>
            {placeCategorySchema.options.map((value) => (
              <option key={value} value={value}>
                {tPlaces(`category.${value}`)}
              </option>
            ))}
          </SelectField>
        </>
      )}
      <button type="submit" className={`${styles.button} ${own.submit}`}>
        {t('submit')}
      </button>
    </form>
  );
}
