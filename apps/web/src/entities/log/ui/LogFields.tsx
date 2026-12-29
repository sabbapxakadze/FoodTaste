'use client';

import { REVIEW_MAX, type Log } from '@foodtaste/contracts';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import type { FormErrors } from '../../../shared/lib';
import { styles, TextArea, TextField, useFieldErrorText } from '../../../shared/ui';
import { today } from '../model/log';
import own from './log.module.css';

export const LOG_FIELDS = ['rating', 'review', 'price', 'visitedOn'];

/** What a person says about a visit, for a new log and for changing one. */
export function LogFields({
  errors,
  currency,
  log,
}: {
  errors: FormErrors;
  currency?: string;
  /** The log being changed. */
  log?: Log;
}) {
  const t = useTranslations('LogForm');
  const errorText = useFieldErrorText();
  const errorId = useId();
  const ratingError = errors.fields.rating;
  const worthIt = log?.worthIt === true ? 'yes' : log?.worthIt === false ? 'no' : '';

  return (
    <>
      {/* Radio buttons: Tab reaches the group and the arrow keys choose. */}
      <fieldset className={styles.field} aria-describedby={ratingError ? errorId : undefined}>
        <legend>{t('rating')}</legend>
        <div className={own.ratings}>
          {Array.from({ length: 10 }, (_, index) => index + 1).map((value) => (
            <label key={value} className={own.rating}>
              <input
                type="radio"
                name="rating"
                value={value}
                required
                defaultChecked={log?.rating === value}
                aria-invalid={ratingError ? true : undefined}
              />
              {value}
            </label>
          ))}
        </div>
        {ratingError && (
          <p id={errorId} className={styles.error}>
            {errorText('rating', ratingError)}
          </p>
        )}
      </fieldset>

      <fieldset className={styles.field}>
        <legend>{t('worthIt')}</legend>
        {(['yes', 'no', ''] as const).map((value) => (
          <label key={value} className={styles.row}>
            <input type="radio" name="worthIt" value={value} defaultChecked={worthIt === value} />
            {t(value === '' ? 'notSaid' : value)}
          </label>
        ))}
      </fieldset>

      <TextArea
        label={t('review')}
        hint={t('reviewHint', { max: REVIEW_MAX })}
        name="review"
        maxLength={REVIEW_MAX}
        defaultValue={log?.review ?? ''}
        error={errors.fields.review}
      />
      <TextField
        label={currency ? t('priceIn', { currency }) : t('price')}
        name="price"
        inputMode="decimal"
        defaultValue={log?.price ?? ''}
        error={errors.fields.price}
      />
      <TextField
        label={t('visitedOn')}
        name="visitedOn"
        type="date"
        min="2000-01-01"
        max={today()}
        defaultValue={log?.visitedOn ?? today()}
        error={errors.fields.visitedOn}
      />
    </>
  );
}
