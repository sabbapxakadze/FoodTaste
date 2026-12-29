# packages/api-client

Typed calls to the API, used by web and mobile. No UI code, no framework imports.

- Every answer with a schema in `@foodtaste/contracts` is parsed with it. Answers that only have a type there (token, providers) are checked by hand.
- Methods throw `ApiError` (`code`, `status`, `details`). UI translates `code` and `details`, never the server's message.
- The access token stays in memory inside the client. Never put it in storage or a cookie.
- Public reads work on a server too (`createApiClient(API_URL)`); never sign in with a shared server client.
- Signed-in calls go through `authorized()`: refresh once on `unauthorized`, one shared refresh at a time.
- Only the web way of signing in exists (cookie). Mobile needs its own refresh-token handling.
- Tests live in `apps/web/src/shared/api`.

Commands: `pnpm --filter @foodtaste/api-client build`, `typecheck`.
