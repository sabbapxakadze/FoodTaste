# packages/contracts

Zod schemas and types for every request and response. One file per topic, exported from `src/index.ts`.

- The shape is defined here once; API and clients never redeclare it.
- No business rules, no I/O. Never import from `apps/*`.
- Request schemas use `z.strictObject`, so unknown fields are refused.
- Within `/api/v1`, only add fields.
