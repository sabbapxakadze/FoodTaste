'use client';

import { createPlaceRequestSchema, placeCategorySchema, type City } from '@foodtaste/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { SignedInOnly } from '../../../entities/session';
import { SimilarList, useSimilar } from '../../../features/confirm-similar';
import { LocationFields } from '../../../features/pick-location';
import { api } from '../../../shared/api';
import { useRouter } from '../../../shared/i18n';
import {
  localName,
  optionalNumber,
  optionalText,
  useForm,
  useHydrated,
} from '../../../shared/lib';
import { ChoiceField, FormAlert, SelectField, styles, SubmitButton, TextField } from '../../../shared/ui';

const FIELDS = ['nameKa', 'nameEn', 'addressKa', 'addressEn', 'lat', 'lng'];
const cityKey = (city: City) => `${city.countryCode}/${city.slug}`;

export function AddPlaceForm({ cities, initial }: { cities: City[]; initial?: string }) {
  const next = initial ? `/places/new?city=${initial}` : '/places/new';
  return (
    <SignedInOnly next={next}>
      <Form cities={cities} initial={initial} />
    </SignedInOnly>
  );
}

function Form({ cities, initial }: { cities: City[]; initial?: string }) {
  const t = useTranslations('AddPlace');
  const tPlaces = useTranslations('Places');
  const locale = useLocale();
  const router = useRouter();
  const ready = useHydrated();
  const similar = useSimilar();
  const [key, setKey] = useState(initial);
  const city = cities.find((c) => cityKey(c) === key) ?? cities[0];

  const { formProps, errors, pending } = useForm({
    schema: createPlaceRequestSchema,
    read: (data) => ({
      nameKa: optionalText(data.get('nameKa')),
      nameEn: optionalText(data.get('nameEn')),
      category: data.get('category'),
      country: city?.countryCode,
      city: city?.slug,
      addressKa: optionalText(data.get('addressKa')),
      addressEn: optionalText(data.get('addressEn')),
      lat: optionalNumber(data.get('lat')),
      lng: optionalNumber(data.get('lng')),
    }),
    send: async (input) => {
      const created = await similar.add(
        [input.nameKa, input.nameEn],
        (name) => api.getSimilarPlaces({ name, country: input.country, city: input.city }),
        (confirmedNotDuplicate) => api.createPlace({ ...input, confirmedNotDuplicate }),
      );
      if (created) router.push(`/${input.country}/${input.city}/${created.slug}`);
    },
    explain: (error) =>
      error.code === 'too_many_requests' ? { fields: { limit: 'daily' } } : undefined,
  });

  if (!city) return <p>{t('noCities')}</p>;

  return (
    <form
      {...formProps}
      className={styles.split}
      onChange={(event) => {
        const name = (event.target as Element).getAttribute('name') ?? '';
        if (['nameKa', 'nameEn', 'city'].includes(name)) similar.reset();
      }}
    >
      <FormAlert errors={errors} fields={FIELDS} />
      <div className={styles.splitMain}>
        <fieldset className={styles.group}>
          <legend>{t('nameGroup')}</legend>
          <p className={styles.hint}>{t('nameHelp')}</p>
          <TextField label={t('nameKa')} name="nameKa" lang="ka" maxLength={120} error={errors.fields.nameKa} />
          <TextField label={t('nameEn')} name="nameEn" lang="en" maxLength={120} error={errors.fields.nameEn} />
          <ChoiceField
            label={t('category')}
            name="category"
            defaultValue={placeCategorySchema.options[0]}
            options={placeCategorySchema.options.map((value) => ({
              value,
              label: tPlaces(`category.${value}`),
            }))}
          />
        </fieldset>
        <fieldset className={styles.group}>
          <legend>{t('addressGroup')}</legend>
          <SelectField
            label={t('city')}
            name="city"
            value={cityKey(city)}
            onChange={(event) => setKey(event.target.value)}
          >
            {cities.map((c) => (
              <option key={cityKey(c)} value={cityKey(c)}>
                {localName(c, locale).text}
              </option>
            ))}
          </SelectField>
          <TextField label={t('addressKa')} name="addressKa" lang="ka" maxLength={120} error={errors.fields.addressKa} />
          <TextField label={t('addressEn')} name="addressEn" lang="en" maxLength={120} error={errors.fields.addressEn} />
        </fieldset>
      </div>
      <div className={styles.splitSide}>
        <LocationFields key={cityKey(city)} city={city} errors={errors.fields} />
      </div>
      <div className={styles.splitEnd}>
        {similar.similar ? (
          <SimilarList
            entries={similar.similar}
            href={(slug) => `/${city.countryCode}/${city.slug}/${slug}`}
            onConfirm={similar.confirm}
          />
        ) : (
          <SubmitButton pending={pending} ready={ready}>
            {t('submit')}
          </SubmitButton>
        )}
      </div>
    </form>
  );
}
