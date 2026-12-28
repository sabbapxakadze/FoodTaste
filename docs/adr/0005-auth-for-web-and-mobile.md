# 0005 - One sign-in system for web and mobile

Accepted, 2026-12-28.

**Decision.** Our own sessions in the API: short access token, rotating hashed refresh token. Cookie on web, secure storage on phones. Providers are pluggable (Google now, Apple with iOS).

**Why.** Mobile must work later without changing the API. The design is proven in FlowDesc (its ADRs 0003, 0042, 0048).

**Note.** Email verification and password reset cannot reach real people until a domain is verified with an email provider. Google sign-in works without one.

**Rejected.** A hosted auth service (another dependency and less to learn). Cookie-only sessions (awkward for phone apps).
