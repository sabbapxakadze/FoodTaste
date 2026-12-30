# Architecture

## Shape

```
Browser ──> Next.js (web) ──/api/*──> NestJS API ──> PostgreSQL
Phone app (later) ─────────────────>      │
                                          └──> photo files (local disk; R2 at deploy)
```

One API, one database: a **modular monolith**. No microservices, queues or Redis until a measured need.

## Repository

```
apps/api             NestJS
apps/web             Next.js
apps/mobile          Expo (phase 9)
packages/contracts   Zod schemas and types for every request and response
packages/api-client  typed API calls used by web and mobile
packages/tokens      design tokens
packages/config      shared TypeScript settings (lint: eslint.config.js at the root)
e2e                  Playwright tests
```

`packages/*` never import from `apps/*`.

## API

```
apps/api/src/
  modules/<name>/   controller (HTTP only), service (rules), repository (queries only)
  common/           guards, pipes, filters, interceptors
  infra/            database, storage, email, config
```

Modules: `auth`, `users`, `geo`, `places` (places, branches, dishes), `logs`, `media`, `social`, `feed`, `lists`, `notifications`, `moderation`, `search`. Search currently lives in `places`, whose tables are all it reads. `/api/v1/data/places.json` is the public ODbL download.

A module uses another only through the service it exports, never its repository or tables. Lint enforces the imports. Where one module's query must filter by another's rules (logs by public author and shown place), the owner gives a sub-query through its service. `logs` owns logs, photos and scores; `media` handles image files; `moderation` owns reports.

### Conventions

- REST under `/api/v1`. Within v1, only additions.
- Input is validated against the schema in `packages/contracts`. OpenAPI is generated from the same schemas (library chosen in phase 1).
- Errors: `{ code, message, requestId, details? }`. `code` is stable; clients translate it.
- Exception: `/api/v1/health` answers with its own status body, also on 503.
- Lists: `{ data, nextCursor }`, cursor paging.
- Time is UTC ISO 8601. A visit date is a plain `YYYY-MM-DD`.
- Text is stored as written; language choice is the client's (`name.ka`, `name.en`).
- Every write checks who owns the thing, inside the service.
- Config is validated at startup. Secrets are never logged.

## Web

Next.js App Router with Feature-Sliced Design: `app > pages > widgets > features > entities > shared`, imports only downward, enforced by lint.

```
apps/web/
  app/       Next.js routes only, each re-exports a page from src/pages
  src/       the FSD layers
```

The exact folder setup that keeps Next.js and FSD from clashing is confirmed in phase 1.

- Public pages (city, place, dish, log, public profile) render on the server so search engines can read them, and are cached.
- Addresses carry the language: `/ka/ge/kutaisi/...`, `/en/ge/kutaisi/...`.
- Components use semantic tokens only.

## Authentication

- Passwords: Argon2id. Google sign-in: authorization code with PKCE.
- Access token: short-lived (15 minutes). Refresh token: random, stored hashed, rotated, reuse revokes the session, 10-second grace for a refresh that raced itself.
- Web: refresh token in an `httpOnly` cookie; access token in memory.
- The only other cookie the web app sets is `theme` (`light` or `dark`; absent means the system's). It holds no personal data and the API never reads it.
- Mobile: refresh token in the device's secure storage, sent in the request body.
- A sign-in lasts as long as it is used at least once in 90 days.

The browser calls `/api/*` on the web app's own address, and the web app forwards it. This keeps the cookie first-party even before there is a domain.

## Photos

The client sends the file to the API as the request body. The API checks the bytes, resizes, converts to WebP, strips metadata and stores the result under a random name through a small storage interface, on local disk (`PHOTOS_DIR`, default `.data/photos`). Clients load photos through the API, which checks who may see them; a photo that is not public needs a signed, short-lived address. Cloudflare R2 is still the plan at deploy: [adr/0008-photos-through-the-api.md](adr/0008-photos-through-the-api.md).

## Hosting (free while building)

| Part | Where |
|---|---|
| Web | Decided later (Vercel Hobby or Render) |
| API | Decided later (Vercel Hobby or Render) |
| Database | Neon free |
| Photos | Cloudflare R2 (local disk until the first deploy) |

The API keeps no state in memory, so either choice works. Options and limits: [adr/0006-free-hosting.md](adr/0006-free-hosting.md).

## Testing

Unit tests for rules, API tests against a real PostgreSQL, a few Playwright tests for main flows. CI runs all of them. Break the code on purpose once to see a new test fail.
