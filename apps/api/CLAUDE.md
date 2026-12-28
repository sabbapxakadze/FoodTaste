# apps/api

NestJS. All business rules live here.

```
src/modules/<name>/  controller (HTTP only), service (rules), repository (queries only)
src/infra/           config, database
src/setup.ts         app settings shared with tests
test/                API tests against a real PostgreSQL
```

- ES modules: relative imports end in `.js`.
- Use another module only through the service it exports.
- Response shapes come from `@foodtaste/contracts`.
- Commands (from the root): `pnpm dev`, `pnpm test`, `pnpm typecheck`.
