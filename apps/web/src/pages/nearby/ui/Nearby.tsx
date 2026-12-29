'use client';

import type { NearbyResponse } from '@foodtaste/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { PlaceItem } from '../../../entities/place';
import { api, ApiError, type ApiErrorCode } from '../../../shared/api';
import { formatDistance, useHydrated } from '../../../shared/lib';
import { styles, useErrorText } from '../../../shared/ui';

type State =
  | { step: 'idle' | 'looking' | 'refused' | 'unavailable' }
  | { step: 'failed'; code: ApiErrorCode }
  | { step: 'found'; places: NearbyResponse['data'] };

/** The position is asked for only after the button, used once, and kept nowhere. */
export function Nearby() {
  const t = useTranslations('Nearby');
  const locale = useLocale();
  const errorText = useErrorText();
  const ready = useHydrated();
  const [state, setState] = useState<State>({ step: 'idle' });

  function find() {
    if (!('geolocation' in navigator)) return setState({ step: 'unavailable' });
    setState({ step: 'looking' });
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        api.getNearby({ lat: coords.latitude, lng: coords.longitude }).then(
          ({ data }) => setState({ step: 'found', places: data }),
          (error) =>
            setState({
              step: 'failed',
              code: error instanceof ApiError ? error.code : 'internal_error',
            }),
        );
      },
      (error) =>
        setState({ step: error.code === error.PERMISSION_DENIED ? 'refused' : 'unavailable' }),
      { timeout: 15_000 },
    );
  }

  return (
    <>
      <p>{t('privacy')}</p>
      <button
        type="button"
        className={styles.button}
        onClick={find}
        disabled={!ready || state.step === 'looking'}
      >
        {t('button')}
      </button>
      <p role="status">
        {state.step === 'looking' && t('looking')}
        {state.step === 'found' && t('found', { count: state.places.length })}
      </p>
      {(state.step === 'refused' || state.step === 'unavailable') && (
        <p className={styles.alert} role="alert">
          {t(state.step)}
        </p>
      )}
      {state.step === 'failed' && (
        <p className={styles.alert} role="alert">
          {errorText(state.code)}
        </p>
      )}
      {state.step === 'found' && (
        <ul className={styles.list}>
          {state.places.map((place) => (
            <PlaceItem
              key={place.branchId}
              place={place}
              country={place.countryCode}
              city={place.citySlug}
              extra={formatDistance(place.distanceMeters, locale)}
            />
          ))}
        </ul>
      )}
    </>
  );
}
