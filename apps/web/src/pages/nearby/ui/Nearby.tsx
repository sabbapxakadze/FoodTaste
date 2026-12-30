'use client';

import type { NearbyResponse } from '@foodtaste/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { api, ApiError, type ApiErrorCode } from '../../../shared/api';
import { Link } from '../../../shared/i18n';
import { useHydrated } from '../../../shared/lib';
import { localAddress } from '../../../shared/lib/names';
import { MapView, Name, styles, useErrorText, type Point } from '../../../shared/ui';
import own from './Nearby.module.css';

type State =
  | { step: 'idle' | 'looking' | 'refused' | 'unavailable' }
  | { step: 'failed'; code: ApiErrorCode }
  | { step: 'found'; places: NearbyResponse['data'] };

type MapState = 'off' | 'loading' | 'failed' | Point[];

/** The position is asked for only after the button, used once, and kept nowhere. */
export function Nearby() {
  const t = useTranslations('Nearby');
  const tPlaces = useTranslations('Places');
  const locale = useLocale();
  const errorText = useErrorText();
  const ready = useHydrated();
  const [state, setState] = useState<State>({ step: 'idle' });
  const [map, setMap] = useState<MapState>('off');

  function find() {
    if (!('geolocation' in navigator)) return setState({ step: 'unavailable' });
    setState({ step: 'looking' });
    setMap('off');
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

  /**
   * Only on request: map pictures come from another site, which learns what area is shown. The
   * list has no coordinates, so each place is asked for them.
   */
  async function showMap(places: NearbyResponse['data']) {
    setMap('loading');
    const answers = await Promise.allSettled(places.map((place) => api.getPlace(place.slug)));
    const points = answers.flatMap((answer, index) => {
      if (answer.status !== 'fulfilled') return [];
      const branch = answer.value.branches.find((b) => b.id === places[index]!.branchId);
      return branch ? [{ lat: branch.lat, lng: branch.lng }] : [];
    });
    setMap(points.length > 0 ? points : 'failed');
  }

  // Written out here because some browsers have no Georgian number and unit data.
  function distance(meters: number) {
    if (meters < 995) return t('meters', { value: String(Math.round(meters / 10) * 10) });
    const value = String(Math.round(meters / 100) / 10);
    return t('kilometers', { value: locale === 'ka' ? value.replace('.', ',') : value });
  }

  const found = state.step === 'found' ? state.places : undefined;

  return (
    <>
      <div className={found ? own.askAgain : own.ask}>
        {!found && (
          <svg
            className={state.step === 'looking' ? own.pinLooking : own.pin}
            viewBox="0 0 96 96"
            aria-hidden="true"
          >
            <circle className={own.ring} cx="48" cy="48" r="30" />
            <circle className={own.ringLate} cx="48" cy="48" r="30" />
            <path d="M48 70s-17-13.6-17-27a17 17 0 0 1 34 0c0 13.4-17 27-17 27ZM48 37a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z" />
          </svg>
        )}
        <p className={own.privacy}>{t('privacy')}</p>
        <button
          type="button"
          className={found ? styles.secondary : styles.button}
          onClick={find}
          disabled={!ready || state.step === 'looking'}
        >
          {found ? t('again') : t('button')}
        </button>
      </div>

      <p className={own.status} role="status">
        {state.step === 'looking' && t('looking')}
        {found && t('found', { count: found.length })}
      </p>
      {(state.step === 'refused' || state.step === 'unavailable') && (
        <div className={own.problem}>
          <p className={styles.alert} role="alert">
            {t(state.step)}
          </p>
          <Link className={styles.link} href="/search">
            {t('search')}
          </Link>
        </div>
      )}
      {state.step === 'failed' && (
        <p className={styles.alert} role="alert">
          {errorText(state.code)}
        </p>
      )}

      {found && found.length > 0 && (
        <div className={own.results}>
          <ol className={own.list}>
            {found.map((place) => {
              const address = localAddress(place, locale);
              return (
                <li key={place.branchId}>
                  <Link
                    className={own.row}
                    href={`/${place.countryCode}/${place.citySlug}/${place.slug}`}
                  >
                    <span className={own.words}>
                      <span className={own.name}>
                        <Name of={place} />
                      </span>
                      <span className={styles.hint}>
                        {tPlaces(`category.${place.category}`)}
                        {address.text && (
                          <>
                            , <span lang={address.lang}>{address.text}</span>
                          </>
                        )}
                      </span>
                      {place.status === 'closed' && (
                        <span className={styles.badge}>{tPlaces('closed')}</span>
                      )}
                    </span>
                    <span className={own.distance}>{distance(place.distanceMeters)}</span>
                  </Link>
                </li>
              );
            })}
          </ol>
          <div className={own.side}>
            {Array.isArray(map) ? (
              <div className={own.map}>
                <MapView label={t('mapLabel')} center={map[0]!} zoom={14} points={map} />
              </div>
            ) : (
              <div className={styles.panel}>
                <p className={styles.hint}>{t('mapNote')}</p>
                {map === 'failed' && (
                  <p className={styles.alert} role="alert">
                    {t('mapFailed')}
                  </p>
                )}
                <button
                  type="button"
                  className={styles.secondary}
                  onClick={() => void showMap(found)}
                  disabled={map === 'loading'}
                >
                  {t('showMap')}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
