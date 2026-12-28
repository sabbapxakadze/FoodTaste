# 0001 - Monorepo with shared contracts

Accepted, 2026-12-28.

**Decision.** One pnpm workspace with `apps/*` and `packages/*`. Zod schemas in `packages/contracts` define every request and response.

**Why.** Web, API and the later phone app cannot drift apart without a compile error. This worked in FlowDesc.

**Rejected.** Separate repositories (types copied by hand). GraphQL (REST covers the screens in the spec, and is simpler to cache and secure).
