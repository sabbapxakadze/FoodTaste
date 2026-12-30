export const THEME_COOKIE = 'theme';
export const themes = ['light', 'dark', 'system'] as const;
export type Theme = (typeof themes)[number];

export const readTheme = (value: string | undefined): Theme =>
  themes.find((theme) => theme === value) ?? 'system';
