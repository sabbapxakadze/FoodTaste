# FoodTaste

A social food diary: log and rate the exact dish or place. Georgia first, Georgian and English, web first, then iOS and Android. Solo developer who is learning NestJS and Next.js here.

## Rules

- **Never commit or push.** Suggest a commit title; the owner commits.
- Explain the approach before writing non-trivial code. Explain new concepts simply.
- One slice per session (database to screen, with tests). No silent extra scope.
- Parallel agents only on separate folders, without touching `package.json` or the lockfile. Explain every part at the end.
- Say what was checked and what was not.
- Business rules live in the API only. Web and mobile are clients of the same API.
- Changing a decision means a new record in `docs/adr/`.

## Read only what the task needs

| Task | Read |
|---|---|
| What the product does, rating and moderation rules | `docs/spec.md` |
| Structure, API conventions, auth, hosting | `docs/architecture.md` |
| Tables | `docs/database.md` |
| Anything about accounts, input, logging or secrets | `docs/security.md` |
| What comes next | `docs/roadmap.md` |
| Why something was chosen | the one matching file in `docs/adr/` |

Inside `apps/*` and `packages/*`, the folder's own `CLAUDE.md` has its local rules. Read `docs/` sections by heading instead of whole files when possible.

## Keeping these files useful

- A new app or package gets a `CLAUDE.md` of at most about 40 lines: purpose, layout, rules, commands. Not deeper folders unless a real need appears.
- No history, progress logs or changelogs in any `CLAUDE.md`. Git and `docs/roadmap.md` hold those.
- When code changes what a doc says, update the doc in the same slice.

## Current state

Phase 1 (foundations). Done: health check from web to database, lint layer rules, CI workflow (not yet run on GitHub), starter tokens, Georgian/English. Phase 2 (accounts): tables, API groundwork and email registration (API only) are done. Next: sign in, then Google, password reset, profile, web screens.

Run: see `README.md`.
