# Security policy

SheafPDF processes documents entirely in the browser. There is no upload endpoint and no server-side
document storage. The only data the server handles is a license key sent to `/api/license`, which is
forwarded to Gumroad for verification and is not logged by the application.

## Supported versions

Only the latest commit on `main` is supported. There are no maintained release branches yet.

## Reporting a vulnerability

Please email **chavansrikar@gmail.com** with the subject **"SheafPDF security"**.

Include:

- a short description of the issue and its impact,
- steps to reproduce, ideally with a minimal PDF or request,
- the browser and operating system you used,
- whether the issue is already public.

Do not open a public GitHub issue for a security report. Do not include real client documents or
license keys. A synthetic file is enough. I aim to acknowledge reports within three business days and to
fix confirmed issues before public disclosure. This is a one-person project, so please allow reasonable
time for a fix.

There is no paid bug bounty.

## In scope

- The Next.js application in this repository.
- Client-side processing, download behavior, and the license activation endpoint.
- Claims made on the marketing, privacy, and terms pages that do not match the actual data flow.

## Out of scope

- Gumroad's checkout, receipts, or license API. Report those to Gumroad.
- Vercel's hosting platform. Report those to Vercel.
- Denial of service through deliberately huge PDFs on your own device.
- Social engineering, physical access, or compromised customer devices.

## Design notes for researchers

- Documents never enter a `fetch` body, `FormData`, or server storage. If you find a path that sends
  document bytes to a server, that is a critical report.
- A pass is a key plus a signed, device-bound token in `localStorage`, not an account. Clearing site data
  removes it locally; the key can be reactivated on another device. There is no server-side device
  registry or customer database to attack.
- The signed token uses ECDSA P-256. The private key is server-only; the public key is safe to ship. The
  token is bound to a random local device ID, so copying it to another browser fails verification.
- Day Pass expiry is based on Gumroad's sale timestamp, not on a local clock the user can reset.
- `/api/license` uses best-effort in-memory rate limiting. Distributed abuse resistance is not claimed.
- The PDF worker is served from the same origin at `/pdf.worker.min.mjs`.
- The app sets `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, a strict referrer policy, and a
  restrictive permissions policy. It does not claim a perfect CSP.
