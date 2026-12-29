import { fontSizes, palette, radii, scale } from './primitives.js';

/** Named by purpose, not by look. Web and mobile use only these. */
export const color = {
  background: palette.white,
  surface: palette.gray50,
  border: palette.gray200,
  text: palette.gray900,
  textMuted: palette.gray600,
  accent: palette.orange700,
  onAccent: palette.white,
  success: palette.green700,
  danger: palette.red700,
} as const;

export const space = {
  xs: scale[1],
  sm: scale[2],
  md: scale[4],
  lg: scale[6],
  xl: scale[8],
} as const;

export const fontSize = {
  sm: fontSizes[14],
  md: fontSizes[16],
  lg: fontSizes[20],
  xl: fontSizes[28],
} as const;

export const radius = {
  sm: radii[4],
  md: radii[8],
} as const;
