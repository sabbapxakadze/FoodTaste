# FoodTaste

A social food diary: log and rate the exact dish or place. See `docs/` for the product and design.

## Run it locally

Needs Node 24, pnpm and PostgreSQL 16.

```powershell
pnpm install
powershell -ExecutionPolicy Bypass -File scripts\setup-db.ps1   # once: creates the database and .env
pnpm dev                                                        # web :3000, API :3001
```

| Command | What it does |
|---|---|
| `pnpm test` | API tests against the local database |
| `pnpm typecheck` | type check everything |
| `pnpm build` | production build |
