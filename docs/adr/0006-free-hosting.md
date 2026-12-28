# 0006 - Free hosting while building

Accepted for the database, 2026-12-28. Where the web and API run is open until the first deploy.

## Decision

Database on a new Neon project. Photos planned on Cloudflare R2 (any S3-compatible store works).

Web and API: decide later. Leading option is two Vercel Hobby projects in Frankfurt. The other is Render under a second account: no rule against it found in Render's terms, acceptable use policy or free plan docs, but its ban on bypassing usage restrictions could be read to cover it.

## Checked on 2026-12-28

- [Vercel Terms](https://vercel.com/legal/terms): Hobby is for "personal or non-commercial use".
- [NestJS on Vercel](https://vercel.com/docs/frameworks/backend/nestjs): supported, the whole app runs as one function.
- [Function limits](https://vercel.com/docs/functions/limitations): request body 4.5 MB, 300 s, 2 GB memory on Hobby.
- [Neon](https://neon.com/pricing): 1 GB and 100 compute-hours per project, no card.
- [R2](https://developers.cloudflare.com/r2/pricing/): 10 GB, free egress. Whether sign-up needs a card: not checked.

## What the API must respect

- **No state in memory.** Instances come and go, so rate limits and sessions live in the database.
- **No long-running work or WebSockets assumed.** Notifications are polled.
- **Photos go straight to storage.** The API gives a short-lived upload address, then processes the file (re-encode, strip metadata, delete the original).
- **Portable.** It stays a normal NestJS app that can also run on an ordinary server.

## If Vercel is chosen

**Before any income (ads, sponsored places, paid accounts, even donations), move off Hobby** to Vercel Pro or another host.

## Rejected

- Render in the same workspace as FlowDesc: the 750 free hours are shared and FlowDesc uses almost all of them.
- Cloudflare Workers: 10 ms CPU on the free plan is a risk for server rendering, and NestJS does not suit it.
- Google Cloud Run: free allowance and no non-commercial limit found, but it needs a billing card. First candidate if we leave Vercel.
