# Security policy

sheaf - PDF Nest processes documents entirely in the browser. There is no upload endpoint, no server-side
document storage, and no account. The server only serves static pages, metadata, and health checks; it
never receives document bytes.

## Supported versions

Only the latest commit on `main` is supported. There are no maintained release branches yet.

## Reporting a vulnerability

Please email **chavansrikar@gmail.com** with the subject **"sheaf - PDF Nest security"**.

Include:

- a short description of the issue and its impact,
- steps to reproduce, ideally with a minimal PDF or request,
- the browser and operating system you used,
- whether the issue is already public.

Do not open a public GitHub issue for a security report. Do not include real client documents. A synthetic
file is enough. I aim to acknowledge reports within three business days and to fix confirmed issues
before public disclosure. This is a one-person project, so please allow reasonable time for a fix.

There is no paid bug bounty.

## In scope

- The Next.js application in this repository.
- Client-side processing and download behavior.
- Claims made on the marketing, privacy, and terms pages that do not match the actual data flow.

## Out of scope

- Vercel's hosting platform. Report those to Vercel.
- Denial of service through deliberately huge PDFs on your own device.
- Social engineering, physical access, or compromised customer devices.

## Design notes for researchers

- Documents never enter a `fetch` body, `FormData`, or server storage. If you find a path that sends
  document bytes to a server, that is a critical report.
- There are no accounts, no entitlement tokens, and no local task counters. Clearing site data removes
  nothing of value because nothing is stored about the user.
- The PDF worker is served from the same origin at `/pdf.worker.min.mjs`.
- The app sets `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, a strict referrer policy, and a
  restrictive permissions policy. It does not claim a perfect CSP.
