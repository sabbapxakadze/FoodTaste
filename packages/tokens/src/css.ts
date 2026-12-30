import { color, darkColor, duration, easing, fontSize, radius, space } from './semantic.js';

/** textMuted -> text-muted */
function kebab(name: string): string {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

/** rem follows the reader's browser text size; 16px is the usual base. */
function rem(pixels: number): string {
  return `${pixels / 16}rem`;
}

function variables<T>(prefix: string, tokens: Record<string, T>, format: (value: T) => string) {
  return Object.entries(tokens).map(
    ([name, value]) => `  --${prefix}-${kebab(name)}: ${format(value)};`,
  );
}

export function toCss(): string {
  const light = [
    '  color-scheme: light dark;',
    ...variables('color', color, String),
    ...variables('space', space, rem),
    ...variables('font-size', fontSize, rem),
    ...variables('radius', radius, (value) => `${value}px`),
    ...variables('duration', duration, (value) => `${value}ms`),
    ...variables('easing', easing, (value) => `cubic-bezier(${value.join(', ')})`),
  ];
  const dark = variables('color', darkColor, String);
  const nested = dark.map((line) => `  ${line}`);
  // The system decides, unless the reader picked a theme (data-theme on <html>).
  return [
    `:root {\n${light.join('\n')}\n}`,
    `@media (prefers-color-scheme: dark) {\n  :root:not([data-theme='light']) {\n${nested.join('\n')}\n  }\n}`,
    `:root[data-theme='light'] {\n  color-scheme: light;\n}`,
    `:root[data-theme='dark'] {\n  color-scheme: dark;\n${dark.join('\n')}\n}`,
    '',
  ].join('\n');
}
