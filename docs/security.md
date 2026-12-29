# Security rules

Every account slice is checked against this list. A rule is done only when it is built and has a test. No "TODO later" comments for anything here: it is built in the slice that needs it, or listed under "Not in version 1".

Sources, read 2026-12-29 (partly, for the longer pages): OWASP cheat sheets for [passwords](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html), [authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html), [reset](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html) and [logging](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html); [NIST SP 800-63B-4](https://pages.nist.gov/800-63-4/sp800-63b.html); [RFC 9700](https://www.rfc-editor.org/rfc/rfc9700.html). Times and limits without a source are our own choice.

## Passwords

- Argon2id, at least 19 MiB memory, 2 iterations, parallelism 1.
- 12 to 128 characters. Above the [OWASP ASVS 5.0](https://github.com/OWASP/ASVS/blob/master/5.0/en/0x15-V6-Authentication.md) minimum of 8, below the 15 it strongly recommends and NIST requires without a second factor.
- Spaces and any Unicode allowed, never cut short. At least one uppercase letter, one lowercase letter, one number and one symbol: `^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\p{L}\p{N}\s]).{12,128}$` with the `u` flag. These rules are our own choice and go against NIST and OWASP. No forced periodic change. Paste and password managers work.
- Refuse breached and common passwords (Pwned Passwords range API, which receives only 5 characters of a hash) and ones built from the app name, email or username. If that service is down, check a local common list and record it.

## Not revealing who has an account

- Sign-in: one message for wrong email, wrong password, unverified and suspended, with similar timing.
- Registration and reset always answer "check your email". An existing owner gets an email saying so.
- Registration asks for the email only. Password, username and name are chosen after opening the link, so no account exists before its email is proven, and nobody can set a password for someone else's address.

## Limits (counted in the database)

- Failed sign-ins per email: 5 free tries, then a wait that doubles, at most 15 minutes. Never a permanent lock. Reset still works.
- Per IP: sign-in (30 per 15 minutes), registration (10 per hour), its completion (20), forgotten password (10), reset (20), password change and account deletion (30 per 15 minutes), Google start and return (30 per 15 minutes) and completion (20 per hour).
- At most 3 registration or reset emails per address per hour.
- Refresh has no limit yet: its tokens are 256 random bits.
- A forwarded client address (`X-Forwarded-For`) is not trusted: the Next.js forwarding passes the client's own value on. Until hosting is chosen, everyone behind the web server shares one per-IP limit. Before launch, set up the real client address for the host and test that it cannot be faked.
- Request bodies have a size limit: 32 kB of JSON everywhere, 8 MB on the photo upload only, which is read after the sign-in and ownership checks.

## Tokens and sessions

- Access token: 15 minutes, signed with one fixed algorithm and a secret of at least 256 bits, checked for signature and expiry.
- A sign-in ends after 90 days without use.
- Refresh token: 256 random bits, stored hashed, rotated on every use. Reuse after the 10-second grace revokes the whole session family and is recorded.
- Cookie: `HttpOnly`, `Secure`, `SameSite=Lax`, path limited to the auth routes. Routes that read it also check `Origin`.
- Reset (30 minutes) and verification (24 hours) tokens: random, hashed, single use.
- After a password reset or change: other sessions end, the owner is emailed, no automatic sign-in.
- Changing the password needs the current one. Deleting the account needs the password or, for accounts without one, a sign-in less than 10 minutes old. Both need a live session in the database. Changing the email is not offered yet.

## Google sign-in

- Authorization code with PKCE, `state` and `nonce`. Verify the ID token's signature, issuer, audience and expiry. Require a verified email.
- Only listed redirect addresses.
- A first Google sign-in (new account or linking to one with the same email) is accepted only for Gmail and Workspace addresses, where Google runs the mailbox ([Google's guide](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token)). Others use email and password.
- The Google sign-up token lives 15 minutes, works once, and only in the browser that started it.

## Recording events

Stored in `audit_events` with time, user id, IP, result and reason: registration, verification, sign-in success and failure, sign-out, reset and change of password or email, refresh reuse, provider link, profile privacy change, account deletion, refused access, rate limit hits, new logs and reports, and every moderator action. Missing, expired or forged access tokens appear only in the request log, so that strangers cannot fill the table.

- In local development only, emails (with their links) are printed in the terminal. The API refuses to start that way in production or on a public address.
- Never logged or stored in logs: passwords, any token, cookies, `Authorization` headers, secrets, connection strings, full email addresses.
- User text is cleaned of line breaks before logging.
- IP addresses are deleted after 90 days.

## Web and API

- Every input validated against its schema; unknown fields refused.
- Only Drizzle queries or parameters, never text glued into SQL.
- Every request checks who owns the thing. Closed by default: a route is private unless marked public.
- Errors never show stack traces or database details.
- Headers: Content-Security-Policy, HSTS, `nosniff`, `Referrer-Policy` (`no-referrer` on reset and verify pages).
- The web script policy (which scripts may run) is added with the account screens; the other headers are in place.
- No cross-origin access.

## Adding places and dishes

- Sign-in needed. Daily limits per person: 10 places, 20 branches, 50 dishes. Each addition is recorded (`place_added`, `branch_added`, `dish_added`).
- An identical name is refused; a similar one needs a confirmation. A branch within 25 m of another of the same business is refused, and one over 50 km from its city.
- Names and addresses refuse control and invisible characters.
- Hidden and merged entries are never served.
- "Nearby" sends a position that is not stored or logged by the app. Check that the chosen host's access logs do not keep it.
- Map tiles are the only other origin the pages may load from.

## Logs, photos and reports

- Only the author changes or deletes a log or its photos. Someone else's answers "not found".
- Public reads leave out hidden logs, private and suspended people's logs, and hidden or merged places, branches and dishes. A private person's ratings still count in averages, and their profile still shows with the number of logs. The reason for hiding is shown only to the author.
- Uploads: only JPEG, PNG and WebP, judged by the bytes (the image library is allowed no other format), at most 8 MB and 50 million pixels. Every photo is re-made as WebP at most 1600 px wide or high, with no metadata, so no location. The file name is random and never built from input.
- A photo of a public log is served to anyone, cached for 5 minutes. Any other needs a signature in the address (HMAC with a key derived from `AUTH_SECRET`, valid 10 minutes, one photo), given only to the author, and is never cached. Whoever gets such an address can use it until it expires.
- Daily limits per person: 50 logs, 100 upload attempts, 20 reports.
- Only visible things can be reported.
- Moderator and admin routes read the role from the database on every request; refusals are recorded. Every moderator action is recorded. A hidden photo is deleted for good.

## Secrets and dependencies

- Secrets only in `.env` or the host's settings, checked at startup.
- CI fails on known serious dependency vulnerabilities; GitHub secret scanning is on.

## Not in version 1

- Two-factor sign-in. Required for moderator accounts before launch.
- An outside security review. Worth doing before launch: a checklist does not prove there are no holes.
