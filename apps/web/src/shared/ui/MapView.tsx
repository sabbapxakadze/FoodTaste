'use client';

import 'leaflet/dist/leaflet.css';

import type { CircleMarker, Map as LeafletMap } from 'leaflet';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { OSM_COPYRIGHT_URL, TILE_URL } from '../config/map';
import styles from './MapView.module.css';

export interface Point {
  lat: number;
  lng: number;
}

/**
 * A small OpenStreetMap map. `points` are marked; `onPick` receives a clicked place, and
 * `onReady` hands out a way to ask for the middle of the map (for keyboard users).
 */
export function MapView({
  label,
  center,
  zoom = 16,
  points,
  onPick,
  onReady,
}: {
  label: string;
  center: Point;
  zoom?: number;
  points: Point[];
  onPick?: (point: Point) => void;
  onReady?: (middle: () => Point) => void;
}) {
  const t = useTranslations('Map');
  const element = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<LeafletMap>();
  const [leaflet, setLeaflet] = useState<typeof import('leaflet')>();
  const pick = useRef(onPick);
  const ready = useRef(onReady);

  useEffect(() => {
    pick.current = onPick;
    ready.current = onReady;
  });

  useEffect(() => {
    let created: LeafletMap | undefined;
    let gone = false;
    // Leaflet needs the browser, so it is loaded only here.
    void import('leaflet').then((L) => {
      if (gone || !element.current) return;
      created = L.map(element.current, { scrollWheelZoom: false });
      created.attributionControl.setPrefix(false);
      L.tileLayer(TILE_URL, {
        maxZoom: 19,
        // The tile server's rules require the Referer.
        referrerPolicy: 'strict-origin-when-cross-origin',
        attribution: `<a href="${OSM_COPYRIGHT_URL}">© OpenStreetMap contributors</a>`,
      }).addTo(created);
      created.on('click', (event) =>
        pick.current?.({ lat: event.latlng.lat, lng: event.latlng.wrap().lng }),
      );
      const made = created;
      ready.current?.(() => {
        const middle = made.getCenter().wrap();
        return { lat: middle.lat, lng: middle.lng };
      });
      setLeaflet(L);
      setMap(created);
    });
    return () => {
      gone = true;
      created?.remove();
      setMap(undefined);
    };
  }, []);

  useEffect(() => {
    map?.setView([center.lat, center.lng], zoom);
  }, [map, center.lat, center.lng, zoom]);

  // The points as text, so that a new array with the same places does not redraw them.
  const marks = JSON.stringify(points.map(({ lat, lng }) => [lat, lng]));
  useEffect(() => {
    if (!map || !leaflet) return;
    const drawn: CircleMarker[] = (JSON.parse(marks) as [number, number][]).map((at) =>
      leaflet
        .circleMarker(at, { radius: 9, className: styles.marker, interactive: false })
        .addTo(map),
    );
    return () => drawn.forEach((marker) => marker.remove());
  }, [map, leaflet, marks]);

  return (
    <div
      ref={element}
      className={styles.map}
      role="region"
      aria-label={`${label}. ${t('keys')}`}
    />
  );
}
