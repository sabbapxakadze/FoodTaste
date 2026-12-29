/**
 * Raw values. Only semantic.ts reads these; components never do.
 * Sizes are plain numbers (pixels) so React Native can use them as they are.
 */
export const palette = {
  white: '#ffffff',
  gray50: '#f7f7f7',
  gray200: '#e2e2e2',
  gray600: '#5c5c5c',
  gray900: '#1a1a1a',
  orange700: '#b34700',
  green700: '#1e6b34',
  red700: '#b3261e',
} as const;

export const scale = { 1: 4, 2: 8, 3: 12, 4: 16, 6: 24, 8: 32 } as const;

export const fontSizes = { 14: 14, 16: 16, 20: 20, 28: 28 } as const;

export const radii = { 4: 4, 8: 8 } as const;
