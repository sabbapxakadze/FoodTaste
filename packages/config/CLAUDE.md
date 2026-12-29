# packages/config

Shared TypeScript settings. No code here.

Lint settings, including the import rules between layers and modules, are in the root `eslint.config.js`; CI is in `.github/workflows/ci.yml`.

- A new shared package is added by name to the lint config's list of `@foodtaste/*` imports.
