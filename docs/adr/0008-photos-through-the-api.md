# 0008 - Photos go through the API to local disk for now

Accepted, 2026-12-29. Changes "photos go straight to storage" in [0006](0006-free-hosting.md) until the first deploy.

## Decision

The client sends the picture to the API as the request body. The API checks it, re-makes it as WebP and keeps it on local disk, behind a small storage interface (`modules/media/photo-storage.ts`). The API also serves the files, so it can decide who may see each one.

## Why

- Building needs no storage account or keys, and tests need no network.
- One request instead of three, and the original file is never stored anywhere.
- A private or hidden log needs a check before its photo is served. A public storage address cannot do that.

## Still the plan at deploy

Cloudflare R2. Before the API runs anywhere but one computer:

- Replace the local-disk storage. Hosts such as Vercel keep no files between requests.
- Choose how large uploads arrive. Vercel accepts request bodies of 4.5 MB (checked 2026-12-28, see 0006) and our limit is 8 MB, so either the client uploads to R2 with a short-lived address and the API processes it from there, or the limit and the client's picture size come down.
- Decide whether public photos are served from R2 or still through the API.

## Cost of this choice

The API reads each upload into memory and does the image work itself.

## Rejected

Setting up R2 now: it needs an account before anything is deployed.
