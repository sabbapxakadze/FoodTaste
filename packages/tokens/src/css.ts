import { color, fontSize, radius, space } from './semantic.js';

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
  const lines = [
    ...variables('color', color, String),
    ...variables('space', space, rem),
    ...variables('font-size', fontSize, rem),
    ...variables('radius', radius, (value) => `${value}px`),
  ];
  return `:root {\n${lines.join('\n')}\n}\n`;
}
