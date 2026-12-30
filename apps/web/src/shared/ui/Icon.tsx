import styles from './ui.module.css';

const paths = {
  eye: 'M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  eyeOff:
    'M3 3l18 18M10.6 5.6A10 10 0 0 1 12 5.5c6.5 0 10 6.5 10 6.5a18 18 0 0 1-3 3.7M6.6 6.9A17 17 0 0 0 2 12s3.5 6.500 10 6.500a10 10 0 0 0 4-.8M9.900 9.900a3 3 0 0 0 4.200 4.200',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  dot: 'M12 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z',
  mail: 'M3 6h18v12H3zM3.500 6.500l8.500 7 8.500-7',
  link: 'M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-5.700-5.700l-1.500 1.500M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 5.700 5.700l1.500-1.500',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  download: 'M12 4v11M7 10.500l5 5 5-5M5 20h14',
  pin: 'M12 21s-7-5.600-7-11a7 7 0 0 1 14 0c0 5.400-7 11-7 11ZM12 8a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5Z',
  target: 'M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12ZM12 2v4M12 18v4M2 12h4M18 12h4',
  // An empty plate with a fork beside it.
  plate:
    'M14 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM14 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM2 4v4.500a1.500 1.500 0 0 0 3 0V4M3.500 4v16',
  unplugged: 'M4 20l4-4M7 11l6 6-1.500 1.500a4.200 4.200 0 0 1-6-6ZM17 13l-6-6 1.500-1.500a4.200 4.200 0 0 1 6 6ZM20 4l-4 4',
};

/** One stroke and weight for every icon. Always beside words or inside a named control. */
export function Icon({ name, className }: { name: keyof typeof paths; className?: string }) {
  return (
    <svg className={className ?? styles.icon} viewBox="0 0 24 24" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}
