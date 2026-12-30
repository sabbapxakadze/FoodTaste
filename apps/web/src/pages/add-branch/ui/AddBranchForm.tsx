'use client';

import { createBranchRequestSchema, type City } from '@foodtaste/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { SignedInOnly } from '../../../entities/session';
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
import { FormAlert, SelectField, styles, SubmitButton, TextField } from '../../../shared/ui';

interface Props {
  place: string;
  cities: City[];
  initial?: string;
}

const FIELDS = ['addressKa', 'addressEn', 'lat', 'lng'];
const cityKey = (city: City) => `${city.countryCode}/${city.slug}`;

export function AddBranchForm(props: Props) {
  const next = `/places/${props.place}/branches/new`;
  return (
    <SignedInOnly next={props.initial ? `${next}?city=${props.initial}` : next}>
      <Form {...props} />
    </SignedInOnly>
  );
}

function Form({ place, cities, initial }: Props) {
  const t = useTranslations('AddPlace');
  const locale = useLocale();
  const router = useRouter();
  const ready = useHydrated();
  const [key, setKey] = useState(initial);
  const city = cities.find((c) => cityKey(c) === key) ?? cities[0];

  const { formProps, errors, pending } = useForm({
    schema: createBranchRequestSchema,
    read: (data) => ({
      country: city?.countryCode,
      city: city?.slug,
      addressKa: optionalText(data.get('addressKa')),
      addressEn: optionalText(data.get('addressEn')),
      lat: optionalNumber(data.get('lat')),
      lng: optionalNumber(data.get('lng')),
    }),
    send: async (input) => {
      await api.createBranch(place, input);
      router.push(`/${input.country}/${input.city}/${place}`);
    },
    explain: (error) =>
      error.code === 'too_many_requests' ? { fields: { limit: 'daily' } } : undefined,
  });

  if (!city) return <p>{t('noCities')}</p>;

  return (
    <form {...formProps} className={styles.split}>
      <FormAlert errors={errors} fields={FIELDS} />
      <div className={styles.splitMain}>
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
        <SubmitButton pending={pending} ready={ready}>
          {t('submit')}
        </SubmitButton>
      </div>
    </form>
  );
}
