'use client';

import type { City } from '@foodtaste/contracts';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { optionalNumber } from '../../../shared/lib';
import { Icon, MapView, styles, TextField, type Point } from '../../../shared/ui';
import own from './LocationFields.module.css';

/**
 * Where the place is: click the map, use the map's middle, use the device's position, or type the
 * coordinates. The values are the form fields `lat` and `lng`.
 */
export function LocationFields({
  city,
  errors,
}: {
  city: City;
  errors: Record<string, string>;
}) {
  const t = useTranslations('Location');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [found, setFound] = useState<Point>();
  const [problem, setProblem] = useState<'refused' | 'unavailable'>();
  const middle = useRef<() => Point>(undefined);

  function choose(point: Point) {
    // Six decimals are about ten centimetres.
    setLat(point.lat.toFixed(6));
    setLng(point.lng.toFixed(6));
  }

  function locate() {
    setProblem(undefined);
    if (!('geolocation' in navigator)) return setProblem('unavailable');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const point = { lat: coords.latitude, lng: coords.longitude };
        choose(point);
        setFound(point);
      },
      (error) => setProblem(error.code === error.PERMISSION_DENIED ? 'refused' : 'unavailable'),
      { enableHighAccuracy: true, timeout: 15_000 },
    );
  }

  const marked = [optionalNumber(lat), optionalNumber(lng)];
  const points =
    typeof marked[0] === 'number' && typeof marked[1] === 'number'
      ? [{ lat: marked[0], lng: marked[1] }]
      : [];
  const inCity = { lat: city.lat, lng: city.lng };

  return (
    <fieldset className={styles.group}>
      <legend>{t('title')}</legend>
      <p className={styles.hint}>{t('help')}</p>
      <div className={own.map}>
        <MapView
          label={t('map')}
          center={found ?? inCity}
          zoom={found ? 17 : 14}
          points={points}
          onPick={choose}
          onReady={(ask) => {
            middle.current = ask;
          }}
        />
      </div>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.secondary}
          onClick={() => middle.current && choose(middle.current())}
        >
          <Icon name="target" />
          {t('useMiddle')}
        </button>
        <button type="button" className={styles.secondary} onClick={locate}>
          <Icon name="pin" />
          {t('useMine')}
        </button>
      </div>
      {problem && (
        <p className={styles.alert} role="alert">
          {t(problem)}
        </p>
      )}
      <div className={styles.pair}>
        <TextField
          label={t('lat')}
          name="lat"
          inputMode="decimal"
          value={lat}
          onChange={(event) => setLat(event.target.value)}
          required
          error={errors.lat}
        />
        <TextField
          label={t('lng')}
          name="lng"
          inputMode="decimal"
          value={lng}
          onChange={(event) => setLng(event.target.value)}
          required
          error={errors.lng}
        />
      </div>
      <p className={styles.hint}>{t('privacy')}</p>
    </fieldset>
  );
}
