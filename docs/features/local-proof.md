# Downloadable local-processing proof

**Branch:** `feature/local-proof`
**Applies to:** every tool result, through the shared `ResultPanel`
**Status:** implemented

## What it is

Every result screen now offers a small **Download proof** action next to the primary download
actions, on desktop and on mobile. It saves `local-proof.json`: a human-readable document that records
what the browser produced and gives the steps to verify the saved files.

Example shape:

```json
{
  "product": "sheaf - PDF Nest",
  "claim": "files processed in browser",
  "uploads": 0,
  "tool": "merge",
  "generatedAt": "2026-11-29T12:00:00.000Z",
  "files": [
    { "name": "merged.pdf", "size": 2048, "sha256": "<64 lowercase hex characters>" }
  ],
  "note": "No file content was sent to a server.",
  "verificationInstructions": ["Save this document next to the output files it lists.", "..."]
}
```

Optional `notes` (for example, a hashing fallback warning) are included when present.

## Why it exists

The result panel already says “Nothing was uploaded”, but a claim in a UI is easy to dismiss. The proof
turns that claim into a portable artifact: a user can keep it with the outputs, re-check the files weeks
later, and show that the bytes they saved are the bytes the browser generated. It differentiates the
product without adding an account, a server, or a paywall.

## How it works

### Hashing

`src/components/tools/ResultPanel.tsx`

- A `useEffect` keyed by the current file list hashes each output with
  `crypto.subtle.digest('SHA-256', bytes)`.
- Bytes come from the same in-memory data used for the download button, so a PDF edited with the
  built-in editor is hashed in its edited form. A stale in-flight hash is ignored if the file list
  changes first.
- Hashes are encoded as lowercase hex by `bytesToHex` in `src/lib/proof.ts`.
- If Web Crypto is missing or a digest fails, the hash field reads
  `unavailable (SHA-256 is not supported in this browser)` and the proof includes an explanatory note.
  The button still works; nothing throws.

The effect only reads bytes already in memory. There is no `fetch`, no `FormData`, and no upload.

### Building and downloading

`src/lib/proof.ts` exposes the pure `buildProofDocument(...)` function. It takes the tool slug, an ISO
timestamp supplied by the caller, the file list with sizes and hashes, the upload count, and optional
notes. It formats pretty JSON and does not read the clock, touch the DOM, or mutate its arguments.

The panel passes `uploads: 0`, the result's `tool` prop, the current file list, and a fresh ISO
timestamp at click time. The document is wrapped in a JSON `Blob` and downloaded through the shared
`downloadBlob` helper as `local-proof.json`. Primary Download/View actions are unchanged.

### Verification

The document tells the reader to run `shasum -a 256 <file>` (macOS) or `sha256sum <file>` (Linux /
Windows) on each output and compare the result with the listed hash. A match confirms the saved bytes
are identical to the browser output. The instructions also state plainly that the proof is a local,
unsigned record generated on the user's device, not a server attestation.

## Accessibility and visual treatment

- Both entry points are real `<button>` elements with the accessible name **Download proof** and a
  focus ring from the shared `Button`.
- The desktop control is a small ghost button in the action row; the mobile control is a compact ghost
  button in the fixed bottom bar. Neither competes with the primary download button.
- The mobile control has a text label and an icon, so it does not depend on hover or a tooltip.

## Where the code lives

| File | Purpose |
| --- | --- |
| `src/lib/proof.ts` | Pure proof-document builder, hex helper, constants |
| `src/components/tools/ResultPanel.tsx` | SHA-256 hashing effect and Download proof buttons |
| `tests/proof.test.ts` | JSON shape, upload count, file entries, exact no-upload note |
| `docs/README.md` | Feature index row |

## Verification

```bash
npm run typecheck
npm test
```

Manual checks:

1. Merge two PDFs; the result screen shows the subtle Download proof action on desktop and mobile.
2. Download the proof: `local-proof.json` opens as pretty JSON with one entry per output file.
3. Run `shasum -a 256 <file>` on a downloaded output; it matches the listed hash.
4. Edit a PDF in the result editor, save, then download the proof: the hash describes the edited file.
5. In a browser without Web Crypto, the proof downloads with a readable `unavailable` hash and note.

## Limitations and trade-offs

- The proof is unsigned. It proves byte identity between the saved outputs and the browser session;
  it cannot prove the browser's processing logic or that no network request ever happened.
- It covers output files, not input files.
- Hashing runs asynchronously after a result appears; a click before hashing finishes records the
  fallback value for files whose hash is not ready.
- Hashing large or numerous outputs costs some main-thread time. It reuses bytes already in memory and
  performs no extra network work.
