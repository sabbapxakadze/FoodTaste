'use client';

import { createDishRequestSchema, dishCategorySchema, type Branch } from '@foodtaste/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { SignedInOnly } from '../../../entities/session';
import { SimilarList, useSimilar } from '../../../features/confirm-similar';
import { api } from '../../../shared/api';
import { useRouter } from '../../../shared/i18n';
import {
  localAddress,
  optionalPrice,
  optionalText,
  useForm,
  useHydrated,
} from '../../../shared/lib';
import { ChoiceField, FormAlert, SelectField, styles, SubmitButton, TextField } from '../../../shared/ui';
import own from './AddDishForm.module.css';

interface Props {
  place: string;
  /** Those of the city the person came from, or all. */
  branches: Branch[];
  currency?: string;
  initial?: string;
  /** Came from the rating form, and goes back to it with the dish chosen. */
  fromLog?: boolean;
}

const FIELDS = ['nameKa', 'nameEn', 'price'];

export function AddDishForm(props: Props) {
  const next = `/places/${props.place}/dishes/new`;
  const query = props.fromLog ? '?from=log' : props.initial ? `?city=${props.initial}` : '';
  return (
    <SignedInOnly next={`${next}${query}`}>
      <Form {...props} />
    </SignedInOnly>
  );
}

function Form({ place, branches, currency, fromLog }: Props) {
  const t = useTranslations('AddDish');
  const tPlace = useTranslations('PlacePage');
  const locale = useLocale();
  const router = useRouter();
  const ready = useHydrated();
  const similar = useSimilar();
  // With one branch there is nothing to choose.
  const [branchId, setBranchId] = useState(branches.length === 1 ? branches[0]!.id : '');
  const branch = branches.find((b) => b.id === branchId) ?? branches[0];
  const address = branch ? `/${branch.countryCode}/${branch.citySlug}/${place}` : '/';
  /** Where a new dish, or a similar one that already exists, leads. */
  const dishAddress = (slug: string) =>
    fromLog ? `/log/new?place=${place}&dish=${slug}` : `${address}/${slug}`;

  const { formProps, errors, pending } = useForm({
    schema: createDishRequestSchema,
    read: (data) => ({
      nameKa: optionalText(data.get('nameKa')),
      nameEn: optionalText(data.get('nameEn')),
      category: data.get('category'),
      branchId: branchId || undefined,
      price: optionalPrice(data.get('price')),
    }),
    send: async (input) => {
      const created = await similar.add(
        [input.nameKa, input.nameEn],
        (name) => api.getSimilarDishes(place, name),
        (confirmedNotDuplicate) => api.createDish(place, { ...input, confirmedNotDuplicate }),
      );
      if (!created) return;
      router.push(dishAddress(created.slug));
      // Drops pages kept in the browser that do not list the new dish yet.
      router.refresh();
    },
    explain: (error) =>
      error.code === 'too_many_requests' ? { fields: { limit: 'daily' } } : undefined,
  });

  return (
    <form
      {...formProps}
      className={own.form}
      onChange={(event) => {
        const name = (event.target as Element).getAttribute('name') ?? '';
        if (['nameKa', 'nameEn'].includes(name)) similar.reset();
      }}
    >
      <FormAlert errors={errors} fields={FIELDS} />
      <fieldset className={styles.group}>
        <legend>{t('nameGroup')}</legend>
        <p className={styles.hint}>{t('nameHelp')}</p>
        <TextField label={t('nameKa')} name="nameKa" lang="ka" maxLength={120} error={errors.fields.nameKa} />
        <TextField label={t('nameEn')} name="nameEn" lang="en" maxLength={120} error={errors.fields.nameEn} />
        <ChoiceField
          label={t('category')}
          name="category"
          defaultValue={dishCategorySchema.options[0]}
          options={dishCategorySchema.options.map((value) => ({
            value,
            label: tPlace(`dishCategory.${value}`),
          }))}
        />
      </fieldset>
      <fieldset className={styles.group}>
        <legend>{t('priceGroup')}</legend>
        {branches.length > 1 && (
          <SelectField
            label={t('branch')}
            hint={t('branchHint')}
            name="branchId"
            value={branchId}
            onChange={(event) => setBranchId(event.target.value)}
          >
            <option value="">{t('noBranch')}</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {localAddress(b, locale).text || `${b.lat.toFixed(4)}, ${b.lng.toFixed(4)}`}
              </option>
            ))}
          </SelectField>
        )}
        <TextField
          label={currency ? t('priceIn', { currency }) : t('price')}
          name="price"
          inputMode="decimal"
          error={errors.fields.price}
        />
      </fieldset>
      {similar.similar ? (
        <SimilarList
          entries={similar.similar}
          href={dishAddress}
          onConfirm={similar.confirm}
        />
      ) : (
        <SubmitButton pending={pending} ready={ready}>
          {t('submit')}
        </SubmitButton>
      )}
    </form>
  );
}
