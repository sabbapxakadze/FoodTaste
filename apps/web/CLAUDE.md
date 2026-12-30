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
  widgets/     header (bottom bar on phones), footer (OpenStreetMap credit), search-form, log-feed
  features/    switch-language, switch-theme, pick-location, confirm-similar, report
  entities/    session (useSession, SignedInOnly), place (list item), log (card, form fields, photos)
  shared/config  languages, script policy, map tiles, site address (WEB_URL), theme cookie
  shared/i18n    Link, request setup, messages/{ka,en}.json
  shared/api     the browser client; server.ts for Server Components
  shared/lib     useForm, names, prices, typed values
  shared/ui      form fields, alerts, page shell, dish cards, auth shell, icons, MapView (Leaflet)
```

- Import only downward, and only through a slice's `index.ts`.
- Call the API through `@foodtaste/api-client`.
- Public pages fetch in Server Components (`shared/api/server`) so search engines can read them; unknown things call `notFound()`. No `loading.tsx` above them: it would turn a 404 into a 200.
- Public pages set canonical and language links with `publicMetadata`.
- After a change, call `router.refresh()`, so that no page kept in the browser shows old data.
- Photo uploads pass through the `/api` rewrite, which keeps at most 10 MB of a body. Raise `experimental.proxyClientMaxBodySize` before allowing larger files.
- A new top-level folder in `app/[locale]` wins over `[country]`, so it can never be a country code.
- Map tiles: follow https://operations.osmfoundation.org/policies/tiles/ (visible credit, Referer, no prefetching, no automated tile loading in tests).
- A person's position is asked only after a button press and is never stored or logged.
- Add a layer folder only when something needs it.
- The look is in `DESIGN.md` at the repo root. Both themes; `data-theme` on `<html>` (from the cookie) wins over the system.
- A CSS `composes` chain stops after one step in Turbopack: compose every class you need.
- Chrome has no Georgian date and money formats: use `shared/lib/format`.
- Content must be visible without scrolling into it (no fade-in on scroll).
- No visible text in components: add the key to both `ka.json` and `en.json`, read it with `useTranslations`.
- Internal links use `Link` from `src/shared/i18n`, so the language stays in the address.
- Styles are CSS Modules using semantic token variables (`var(--color-text)`), no raw colors or sizes for spacing and type.
- Forms use `useForm` with the schema from contracts. A new error or field reason needs a text in `Errors` or `FieldErrors`.
- Every page is rendered per request (the script nonce). No inline `style=` or `<script>`: the policy blocks them.
- Sign-in state lives in memory and an HttpOnly cookie. Never browser storage.
- `next/root-params` works in Server Components only, not in Server Actions or route handlers.

Commands: `pnpm --filter @foodtaste/web test`, `typecheck`, `build`.
