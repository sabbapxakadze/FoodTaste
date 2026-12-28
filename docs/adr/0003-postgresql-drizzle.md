# 0003 - PostgreSQL with Drizzle

Accepted, 2026-12-28.

**Decision.** PostgreSQL, Drizzle ORM, trigram search inside the database.

**Why.** The data is relational. Drizzle stays close to SQL and is already familiar. No separate search service to run.

**Rejected.** MongoDB (poor fit for these relations). Prisma (hides more SQL). Supabase (its sign-in, storage and generated API overlap with what NestJS does here, and its free projects pause after a week of inactivity).
