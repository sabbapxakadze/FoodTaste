# packages/tokens

Design tokens, one source for web and mobile, with a light (`color`) and a dark (`darkColor`) theme.

```
src/primitives.ts  raw values, private to this package
src/semantic.ts    values named by purpose, the public API
src/css.ts         turns semantic tokens into CSS variables
src/build-css.ts   writes dist/tokens.css
```

- Components use semantic tokens only. Primitives are not exported.
- Sizes are plain numbers in pixels (React Native). CSS output uses rem for space and type.
- No platform code in `index.ts` or `semantic.ts`: no DOM, no Node.
- Web: import `@foodtaste/tokens/tokens.css`, then `var(--color-text)`, `var(--space-md)`,
  `var(--font-size-lg)`, `var(--radius-md)`. `textMuted` becomes `--color-text-muted`.
- Mobile: `import { color, space } from '@foodtaste/tokens'`.

Commands: `pnpm --filter @foodtaste/tokens build` (also regenerates the CSS).
`dev` only watches TypeScript: after changing a token, run `build` again.

`data-theme="light"` or `"dark"` on `<html>` overrides the system theme.
