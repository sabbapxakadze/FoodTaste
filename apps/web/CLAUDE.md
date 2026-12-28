# apps/web

Next.js App Router with Feature-Sliced Design. Shows data and sends requests: no business rules, no database access.

```
app/    routes only, each re-exports a page from src/pages
pages/  stays empty, stops Next.js from reading src/pages
src/    FSD layers: app > pages > widgets > features > entities > shared
```

- Import only downward, and only through a slice's `index.ts`.
- Call the API through `@foodtaste/api-client`.
- Add a layer folder only when something needs it.
