# Compare PDFs

**Branch:** `feature/compare-pdf`
**Route:** `/tools/compare-pdfs`
**Status:** implemented

## What it is

A local text diff for two PDFs. Load an original and a revised file, and the tool returns
`comparison.txt`: a plain-text unified-style report with `---` / `+++` file headers, an `@@` hunk
header, and one prefixed line per entry (` ` unchanged, `-` removed, `+` added).

## Why it exists

Reviewing a revised contract, invoice, or manual usually means eyeballing two PDFs side by side.
That is slow, and it misses small wording changes. A text diff answers “what changed in the words?”
instantly. It stays honest about what it cannot do: it is not a visual comparison and it does not
recognise scanned pages.

## How it works

### Text extraction

`src/components/tools/CompareTool.tsx` holds two `useSinglePdf()` hooks, so each slot keeps its own
file, page count, loading state, and error state. The cards use the shared `FileList`, whose `data`
prop enables the existing thumbnail and Edit affordance; an edited copy replaces that slot's input
through `useSinglePdf().replace()`.

Both files are read with `extractPdfText(input, { pageMarkers: true })` from
`src/lib/pdf/text.ts`. The `--- Page N ---` markers anchor the diff to pages and stop long documents
from collapsing into one undifferentiated block of text. pdf.js runs in this tab; nothing is fetched
or uploaded.

### Diff algorithm

`src/lib/diff.ts` exports a pure `diffLines(a, b)`:

1. Normalise CRLF and split each text into lines, ignoring only the trailing newline.
2. Build the longest common subsequence table over the two line arrays (`Uint32Array`, O(n·m)).
3. Walk the table from the start, emitting `same`, `removed` (from the original), and `added` (from
   the revised file) entries in reading order.

`formatDiffText()` renders those entries as the downloadable plain text. The pure functions are
covered by `tests/diff.test.ts` (identical text, insertions, deletions, replacements, blank lines,
CRLF, empty input, and LCS ordering).

### Result

The component returns a `ToolResult` with `name: 'comparison.txt'`, a `text/plain;charset=utf-8`
blob built with `bytesToBlob`, and a meta line counting added and removed lines. The shared
`ResultPanel` and `ResultViewer` then provide the success screen, download button, text preview, and
Copy text action with no tool-specific code.

## Limits and trade-offs

- **Text-layer PDFs only.** If a PDF has no selectable text, extraction reports that it looks like a
  scan instead of producing a misleading empty diff. Run OCR locally with Make PDF searchable first.
- **No visual or pixel diff.** Images, fonts, colours, layout, and page geometry are not compared.
  Two visually different pages with identical text produce no changes.
- **Line-based, not word-based.** A single edited word is reported as one removed line and one added
  line. Reordered lines are shown as separate removals and additions.
- **Extraction is reading-order based.** Complex columns and tables may reorder text; page markers
  make the affected page easy to find.
- **Bounded by document size.** Line extraction is capped at 500 pages by the shared text helper,
  and the LCS table grows with the product of the two line counts.

## Accessibility and privacy

- Two labelled slots (`Original` / `Revised`) make the input roles explicit.
- Loading, errors, and the honest-limits note use the shared `Alert` and `role="status"` text.
- `RunBar` disables the action until both PDFs are loaded, and keeps it reachable on phones.
- Both documents stay in browser memory; there is no upload endpoint, account, or quota.

## Verification

```bash
npm run typecheck
npm test
```

Manual checks:

1. Open `/tools/compare-pdfs` and load two text PDFs with a few edited lines.
2. Confirm added lines appear with `+`, removed lines with `-`, and page markers with `--- Page N ---`.
3. Open View result and use Copy text, then download `comparison.txt`.
4. Load two identical PDFs and confirm the result says the text layers match.
5. Load a scan and confirm the readable “no text layer” error with the OCR next step.
6. Use Edit on either file card and confirm the diff uses the edited copy.
