'use client';

import { REVIEW_MAX, type Log } from '@foodtaste/contracts';
import { useTranslations } from 'next-intl';
import { useId, type ReactNode } from 'react';
import type { FormErrors } from '../../../shared/lib';
import { styles, TextArea, TextField, useFieldErrorText } from '../../../shared/ui';
import { today } from '../model/log';
import own from './form.module.css';

export const LOG_FIELDS = ['rating', 'review', 'price', 'visitedOn'];

const SCORES = Array.from({ length: 10 }, (_, index) => index + 1);

/**
 * What a person says about a visit, for a new log and for changing one. Two columns on wide
 * screens: the judgement first, then the pictures and words.
 */
export function LogFields({
  errors,
  currency,
  log,
  before,
  photos,
}: {
  errors: FormErrors;
  currency?: string;
  /** The log being changed. */
  log?: Log;
  /** What is being rated: shown above the score. */
  before?: ReactNode;
  /** The picture controls, shown above the review. */
  photos?: ReactNode;
}) {
  const t = useTranslations('LogForm');
  const errorText = useFieldErrorText();
  const errorId = useId();
  const ratingError = errors.fields.rating;
  const worthIt = log?.worthIt === true ? 'yes' : log?.worthIt === false ? 'no' : '';

  return (
    <div className={own.sheet}>
      <div className={own.column}>
        {before}

        {/* Radio buttons: Tab reaches the group and the arrow keys choose. */}
        <fieldset className={own.score} aria-describedby={ratingError ? errorId : undefined}>
          <legend className={own.legend}>
            <span>{t('rating')}</span>
            {/* The chosen score, large. The stylesheet shows the one that is checked. */}
            <span className={own.readout} aria-hidden="true">
              {SCORES.map((value) => (
                <span key={value}>{value}</span>
              ))}
            </span>
          </legend>
          <div className={own.tiles}>
            {SCORES.map((value) => (
              <label key={value} className={own.tile}>
                <input
                  className={own.choice}
                  type="radio"
                  name="rating"
                  value={value}
                  required
                  defaultChecked={log?.rating === value}
                  aria-invalid={ratingError ? true : undefined}
                />
                <span>{value}</span>
              </label>
            ))}
          </div>
          {ratingError && (
            <p id={errorId} className={styles.error}>
              {errorText('rating', ratingError)}
            </p>
          )}
        </fieldset>

        <fieldset className={own.group}>
          <legend className={own.legend}>{t('worthIt')}</legend>
          <div className={own.segments}>
            {(['yes', 'no', ''] as const).map((value) => (
              <label key={value} className={own.segment}>
                <input
                  className={own.choice}
                  type="radio"
                  name="worthIt"
                  value={value}
                  defaultChecked={worthIt === value}
                />
                <span>{t(value === '' ? 'notSaid' : value)}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div className={own.column}>
        {photos}
        <div className={own.words}>
          <TextArea
            label={t('review')}
            hint={t('reviewHint', { max: REVIEW_MAX })}
            name="review"
            maxLength={REVIEW_MAX}
            defaultValue={log?.review ?? ''}
            error={errors.fields.review}
          />
        </div>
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
      </div>
    </div>
  );
}
