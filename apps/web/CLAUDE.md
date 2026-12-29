# apps/web

Next.js App Router with Feature-Sliced Design. Shows data and sends requests: no business rules, no database access.

```
app/[locale]/  routes only, each re-exports from src
proxy.ts       adds the language to addresses and the script policy; never touches /api
instrumentation-client.ts  stops zod from using eval (the policy forbids it)
pages/         stays empty, stops Next.js from reading src/pages
src/           FSD layers: app > pages > widgets > features > entities > shared
  app/         root layout, fonts, global CSS
  pages/       one slice per screen, its forms included
  widgets/     header
  entities/session  who is signed in (useSession)
  shared/config  languages (routing)
  shared/i18n    Link, request setup, messages/{ka,en}.json
  shared/api     the one API client
  shared/lib     useForm, useFragmentToken
  shared/ui      form fields, alerts, page shell
```

- Import only downward, and only through a slice's `index.ts`.
- Call the API through `@foodtaste/api-client`.
- Add a layer folder only when something needs it.
- No visible text in components: add the key to both `ka.json` and `en.json`, read it with `useTranslations`.
- Internal links use `Link` from `src/shared/i18n`, so the language stays in the address.
- Styles are CSS Modules using semantic token variables (`var(--color-text)`), no raw colors or sizes for spacing and type.
- Forms use `useForm` with the schema from contracts. A new error or field reason needs a text in `Errors` or `FieldErrors`.
- Every page is rendered per request (the script nonce). No inline `style=` or `<script>`: the policy blocks them.
- Sign-in state lives in memory and an HttpOnly cookie. Never browser storage.
- `next/root-params` works in Server Components only, not in Server Actions or route handlers.

Commands: `pnpm --filter @foodtaste/web test`, `typecheck`, `build`.
