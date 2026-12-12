---
status: accepted, the Autofill request amended by ADR-0023
---

# Photos are uploaded through the API; Autofill reads them by key

The browser downscales a photo to at most 2,000 px on the long side and about 1 MB of JPEG, well under Vercel's 4.5 MB body limit. It then posts it as `multipart/form-data` to `POST /api/photos`. The API checks that it is a JPEG, PNG or WebP by its magic bytes, writes it under a new random key and returns the key. The Owner's form holds only the key. `POST /api/autofill` takes that key, reads the bytes through the storage port and sends them to Claude as base64. A Bottle stores the key on save.

## Considered options

- **Presigned uploads straight to the bucket** were rejected: they need bucket CORS, and the API would have to verify the object afterwards. That saves a few hundred kilobytes per Bottle on a container that is idle most of the time.
- **Passing Claude the public photo URL** was rejected: it makes Autofill depend on Anthropic reaching the bucket, and tests could no longer use a fake storage.

## Consequences

- An upload whose Bottle is never saved is an orphan, which the daily sweep removes (ADR-0013).
- `POST /api/photos` takes no antiforgery token. The session cookie is `SameSite=Lax`, so another site's form cannot post a photo in an Owner's name.
- Re-running Autofill on the edit page reuses the stored key; replacing the photo uploads a new one.
