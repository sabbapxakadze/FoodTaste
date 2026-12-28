# FoodTaste roadmap

A social food diary: log and rate the exact dish you ate, or a whole place, and see what others recommend. Kutaisi first, built so other cities and countries are only new data.

## Stack

| Part | Choice |
|---|---|
| Repository | pnpm monorepo |
| API | NestJS, REST under `/api/v1`, OpenAPI |
| Database | PostgreSQL, Drizzle |
| Shared | Zod contracts, typed API client, design tokens |
| Web | Next.js (React), Feature-Sliced Design |
| Mobile (later) | React Native with Expo, iOS first |

```
apps/api            NestJS: all business rules live here
apps/web            Next.js
apps/mobile         added in phase 9
packages/contracts  request and response schemas
packages/api-client typed calls, used by web and mobile
packages/tokens     design tokens, one source for web and mobile
```

## Rules that keep one backend for web and mobile

1. Every business rule is in the API. Next.js shows data and sends requests; it never touches the database.
2. The API is versioned. Installed phone apps update slowly, so `/api/v1` changes only by adding.
3. Sign-in works with a cookie (web) and with a token stored securely on the phone, from the first auth slice.
4. Sign-in providers are pluggable, so Sign in with Apple is an addition, not a rewrite.
5. Photos are uploaded and served the same way for every client.
6. Errors have stable codes. Each client writes its own Georgian and English text.
7. Lists are paged with cursors.
8. Notifications are stored once; web and push are delivery channels.
9. Account deletion, report and block are API features from the start.

## Phases

Each phase is split into small slices: one feature from database to screen, with tests.

Screens before phase 5 look plain on purpose. They still use tokens and shared components only, so the redesign changes the design system instead of every screen.

| # | Phase | Contents | Done when |
|---|---|---|---|
| 0 | Spec and decisions | Product spec, data model, architecture, decision records | You have approved them |
| 1 | Foundations | Monorepo, layer lint rules, CI, local Postgres, API and web skeletons, plain starter tokens, Georgian and English setup | One request works from the web page to the database, on your computer |
| 2 | Accounts | Email and Google sign-in, sessions, profile, privacy setting, account deletion | A person can register, sign in and delete their account |
| 3 | Places and dishes | Countries, cities, places, branches, dishes, OpenStreetMap import, search, duplicate handling, public pages | Real Kutaisi places are findable in both languages |
| 4 | Logging | 1 to 10 rating, "worth the price?", photo, review, diary, report button, hiding content | A person can log a dish and see it in their diary |
| 5 | Visual design | Visual direction, full tokens, component library, Georgian and English fonts, light and dark, redesign of the screens built so far | A design system page shows every component and the screens use it |
| 6 | Social | Follow, feed, likes, comments, lists, want to try, notifications, block | Two people see and react to each other's logs |
| 7 | Moderation and places' owners | Moderator tools, content filter, duplicate merging, page claiming, replies | A report can be handled from start to end |
| 8 | Web launch | Security pass, speed, backups, monitoring, terms and privacy pages, lawyer check, Kutaisi content | Strangers can use it |
| 9 | iOS | Expo app on the same API, Sign in with Apple, push, store review | It is in the App Store |
| 10 | Android | Same app, Android testing, Play review | It is in Google Play |

Business accounts (paid) come after phase 8, once there are users to show restaurants.

## Apple requirements to plan for

From the [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/), checked 2026-12-28:

- 1.2: user content needs filtering, reporting with timely responses, blocking and published contact details.
- 4.8: with Google sign-in, an equivalent privacy-friendly option must also be offered (Sign in with Apple qualifies).
- 5.1.1(v): account deletion inside the app (wording not read verbatim; recheck before phase 9).

## Not decided yet

- Where the web and API run; decided before the first deploy, at the latest in phase 8 (see `adr/0006-free-hosting.md`).
- Final name.
