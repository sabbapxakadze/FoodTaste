# FoodTaste

A social food diary: log and rate the exact dish or place. See `docs/` for the product and design.

## Run it locally

Needs Node 24, pnpm and PostgreSQL 16.

```powershell
pnpm install
powershell -ExecutionPolicy Bypass -File scripts\setup-db.ps1   # once: creates the database and .env
pnpm db:migrate                                                 # create or update the tables
pnpm dev                                                        # web :3000, API :3001
```

| Command | What it does |
|---|---|
| `pnpm test` | all tests; API tests use a separate `foodtaste_test` database |
| `pnpm --filter @foodtaste/api db:generate` | write a migration after changing the schema |
| `pnpm import:osm` | bring Kutaisi places in from OpenStreetMap (adds only what is new) |
| `pnpm typecheck` | type check everything |
| `pnpm build` | production build |

## Demo data

`pnpm seed:demo` adds made-up ratings and drawn photos to the dish `civiki` at `bravo`; `pnpm seed:demo remove` takes them out. Local database only. Stop `pnpm dev` first: the command rebuilds the API.
