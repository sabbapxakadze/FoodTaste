import { durations, fontSizes, palette, radii, scale } from './primitives.js';

/** Named by purpose, not by look. Web and mobile use only these. */
export const color = {
  background: palette.stone50,
  surface: palette.white,
  border: palette.stone200,
  text: palette.stone900,
  textMuted: palette.stone600,
  accent: palette.orange700,
  onAccent: palette.white,
  onPhoto: palette.white,
  scrim: palette.shade,
  success: palette.green700,
  danger: palette.red700,
} as const;

/** The same names for the dark theme. */
export const darkColor: Record<keyof typeof color, string> = {
  background: palette.stone950,
  surface: palette.stone800,
  border: palette.stone700,
  text: palette.stone300,
  textMuted: palette.stone400,
  accent: palette.orange400,
  onAccent: palette.stone950,
  onPhoto: palette.white,
  scrim: palette.shade,
  success: palette.green300,
  danger: palette.red300,
};

export const space = {
  xs: scale[1],
  sm: scale[2],
  ms: scale[3],
  md: scale[4],
  lg: scale[6],
  xl: scale[8],
  xxl: scale[12],
  xxxl: scale[16],
} as const;

export const fontSize = {
  sm: fontSizes[14],
  md: fontSizes[16],
  lg: fontSizes[20],
  xl: fontSizes[28],
  xxl: fontSizes[44],
  display: fontSizes[80],
  hero: fontSizes[96],
  score: fontSizes[176],
} as const;

export const radius = {
  sm: radii[4],
  md: radii[8],
  lg: radii[16],
  pill: radii.full,
} as const;

/** Milliseconds. */
export const duration = {
  quick: durations[120],
  base: durations[220],
  slow: durations[800],
} as const;

/** Fast start, soft landing. */
export const easing = { out: [0.2, 0.8, 0.2, 1] } as const;
