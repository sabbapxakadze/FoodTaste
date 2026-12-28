# 0004 - Next.js with Feature-Sliced Design

Accepted, 2026-12-28.

**Decision.** Next.js (React) for the web, structured with FSD. It holds no business rules and never touches the database.

**Why.** Public restaurant and dish pages must be readable by search engines, which server rendering helps with.

**Rejected.** React with Vite (FlowDesc's choice): public pages would start empty until JavaScript runs.
