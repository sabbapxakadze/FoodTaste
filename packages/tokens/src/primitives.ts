/**
 * Raw values. Only semantic.ts reads these; components never do.
 * Sizes are plain numbers (pixels) so React Native can use them as they are.
 */
export const palette = {
  white: '#ffffff',
  /** Black at 78%, to keep words readable on a photo. */
  shade: '#000000c7',
  stone50: '#f6f5f2',
  stone200: '#dedbd5',
  stone300: '#eeebe5',
  stone400: '#b6b1a8',
  stone600: '#5e5a53',
  stone700: '#3a3733',
  stone800: '#24221f',
  stone900: '#1b1a18',
  stone950: '#171614',
  orange400: '#ee8a3a',
  orange700: '#a64a08',
  green300: '#86cf98',
  green700: '#1e6b34',
  red300: '#f2938c',
  red700: '#b3261e',
} as const;

export const scale = { 1: 4, 2: 8, 3: 12, 4: 16, 6: 24, 8: 32, 12: 48, 16: 64 } as const;

export const fontSizes = { 14: 14, 16: 16, 20: 20, 28: 28, 44: 44, 80: 80, 96: 96, 176: 176 } as const;

export const radii = { 4: 4, 8: 8, 16: 16, full: 999 } as const;

export const durations = { 120: 120, 220: 220, 800: 800 } as const;
