# 0002 - NestJS for the API

Accepted, 2026-12-28.

**Decision.** NestJS, organised as a modular monolith.

**Why.** Its modules, dependency injection and guards suit an app with many areas, and the owner wants to learn it.

**Cost.** New concepts alongside Next.js. Using Zod instead of the usual class validation needs a small adapter, chosen in phase 1.

**Rejected.** Express (already known from FlowDesc, less built-in structure). Microservices (no need at this size).
