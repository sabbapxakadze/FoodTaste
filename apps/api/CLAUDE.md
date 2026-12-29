# apps/api

NestJS. All business rules live here.

```
src/modules/<name>/  controller (HTTP only), service (rules), repository (queries only)
                     auth, users, geo, places (with search), logs (and scores), media (photos),
                     moderation, audit (security record), rate-limit, health
src/infra/           config, database, schema.ts (all tables), drizzle/ holds migrations
src/common/          errors, input checking (ZodPipe), request id and logging
src/setup.ts         app settings shared with tests
test/                API tests against a real PostgreSQL
```

- ES modules: relative imports end in `.js`.
- Use another module only through the service it exports.
- Response shapes come from `@foodtaste/contracts`.
- Every route needs sign-in unless marked `@Public()`. Ownership is checked in the service.
- Throw `ApiError`; validate every input with `ZodPipe`. Log errors only through `safeError`.
- Commands (from the root): `pnpm dev`, `pnpm test`, `pnpm typecheck`.
