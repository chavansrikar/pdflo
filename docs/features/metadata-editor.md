# PDF metadata editor

**Branch:** `feature/metadata-editor`
**Route:** `/tools/edit-pdf-metadata`
**Status:** implemented

## What it is

A viewer and editor for the document properties stored inside a PDF:

- **Title**
- **Author**
- **Subject**
- **Keywords**
- **Creator app**
- **Producer**
- **Creation date** (read-only)
- **Modification date** (read-only, with an option to stamp it on save)

Load a PDF and the fields populate from the file. Edit any field, clear a field to remove that value, then
save a new copy. Page content, page order, and page count are unchanged. The tool also removes any stale
XMP metadata stream so readers show one consistent set of values.

## Why it exists

Metadata is the part of a PDF people forget. It shows up in browser tabs, document properties, search
results, and records systems. A file exported from a word processor often carries an internal project name
as the title, a colleague’s name as the author, and the producer of the exporting app. That is confusing at
best and leaky at worst.

Clean PDF already strips metadata as part of a broader privacy pass. It is intentionally destructive and
does not let you *set* anything. There was no way to answer simple questions such as:

- “Can I change this file’s title without opening Word?”
- “The author is wrong; can I correct it?”
- “I need keywords for my records system.”
- “Why does my PDF reader show a different author than the file properties?”

The metadata editor fills that gap. It is the non-destructive counterpart to Clean PDF.

## How it works

### Reading

`src/lib/pdf/metadata.ts` → `readPdfMetadata()`

1. Loads the PDF with the shared `loadPdf()` helper, so encrypted and damaged files produce readable
   errors.
2. Reads the classic Info dictionary with pdf-lib’s getters: `getTitle()`, `getAuthor()`,
   `getSubject()`, `getKeywords()`, `getCreator()`, `getProducer()`.
3. Reads `getCreationDate()` and `getModificationDate()` defensively. A malformed date is shown as
   “Not set” instead of failing the whole tool.
4. Trims strings and returns a plain object for form state.

The editor reads the **Info dictionary**, not XMP. PDFs can carry both, and they can disagree. The save
path resolves that conflict by removing XMP.

### Editing

`src/components/tools/MetadataTool.tsx`

- Form state is a `PdfMetadataFields` object with six strings.
- Loading a different PDF resets the form to that file’s values.
- “Use file name” fills the title with the filename minus `.pdf`.
- “Clear all fields” empties every editable field locally; nothing is written until Save.
- A checkbox controls whether the modification date is stamped with the current time (default on).
- The creation date is never changed.
- A short status line says whether the fields differ from the values that were read.

### Saving

`writePdfMetadata()`

1. Loads the source PDF.
2. Rejects a document with zero pages.
3. Writes each field with `setTitle`, `setAuthor`, `setSubject`, `setKeywords`, `setCreator`, and
   `setProducer`.
4. Parses the keyword string into an array (see below).
5. Optionally sets the modification date to `new Date()`.
6. Deletes the catalog’s `Metadata` entry, removing the XMP stream.
7. Saves with object streams and returns the bytes.

Empty fields are written as empty strings or an empty keyword array. That is what the form implies: a
cleared field removes the old value rather than silently keeping it.

The result is a new file named `<original>-metadata.pdf`. The original bytes are never modified.

### Keyword parsing

`parseKeywords()`

- Splits on commas, semicolons, and new lines.
- Trims whitespace around each entry.
- Drops blank entries.
- Removes duplicates case-insensitively while preserving the first spelling.

For example, `Invoice, , invoice; receipt` becomes `["Invoice", "receipt"]`.

### Info dictionary versus XMP

The PDF specification allows metadata in two places:

- The **Info dictionary** — simple key/value strings such as `/Title` and `/Author`.
- **XMP** — an XML stream in the catalog, often richer and sometimes written by Adobe tools.

Readers do not agree on which one wins. If only the Info dictionary is updated, a reader that prefers XMP
may keep showing the old values. Removing the XMP stream avoids that split-brain state. The trade-off is
that XMP-only fields (for example, some creative-software history) are lost. For a metadata editor aimed at
titles, authors, and keywords, one authoritative set of values is the better outcome.

## Responsive behavior

The tool uses the existing breakpoints (`sm` = 640 px, `lg` = 1024 px).

| Screen | File and date panels | Form | Actions |
| --- | --- | --- | --- |
| Phone (< 640 px) | Full width, stacked | Every field is full width; title’s “Use file name” button sits below the input | Checkbox and “Clear all fields” stack; the run bar is sticky at the bottom |
| Tablet (640–1023 px) | Full width | Author/Subject and Creator/Producer pair into two columns | Checkbox left, clear button right |
| Desktop (≥ 1024 px) | Full width inside the tool column | Same two-column pairs; title spans the row | Same, with more breathing room |

- Inputs use the shared `Input` primitive (`h-11`, 16 px text on mobile), so iOS does not zoom on focus.
- The title row uses `flex-col` on phones and `sm:flex-row` on larger screens, so the helper button never
  squeezes the input.
- The date panel is a two-column grid from `sm` up and a single column on phones.
- The run bar keeps its mobile sticky behavior, including the safe-area inset.
- Long values are not truncated in the form; the inputs scroll horizontally while editing.

## Accessibility

- Every input has a visible `<label>` through the shared `Field` primitive.
- Hints are associated with the field visually; the input IDs are unique and stable.
- The dates are a definition list, not a table, so screen readers read label/value pairs.
- The “Update the modification date” control is a native checkbox with a description.
- “Clear all fields” is disabled when every field is already empty.
- Saving reports progress through the run bar and the shared result panel.
- Errors use the shared `Alert` with readable copy.
- The result panel and inspector provide the post-save preview and keyboard navigation.

## Tools and libraries used, and why

| Tool | Role | Why |
| --- | --- | --- |
| `pdf-lib` | Read and write Info metadata, remove XMP, save the PDF | Already the app’s PDF engine; no new dependency and no upload. |
| `PDFName` | Delete the catalog’s `Metadata` entry | The low-level API needed to remove the XMP stream. |
| React 19 | Form state and async load | Existing stack. |
| Tailwind CSS | Responsive form layout | Existing tokens and breakpoints. |
| `lucide-react` | `Tags` and `CalendarClock` icons | Existing icon set and stroke weight. |
| `useTaskRunner` | Busy, error, and result state | Shared lifecycle used by every tool; no quotas or paywalls. |

No new npm packages were added.

## Where the code lives

| File | Purpose |
| --- | --- |
| `src/lib/pdf/metadata.ts` | `readPdfMetadata`, `writePdfMetadata`, `parseKeywords`, `metadataChanged`, types |
| `src/components/tools/MetadataTool.tsx` | Form, metadata load, save flow, result panel |
| `src/lib/tools.ts` | Tool metadata, SEO copy, FAQs, category, related tools |
| `src/lib/tool-extras.ts` | Advanced guidance and alternatives |
| `src/components/ToolIcon.tsx` | `Tags` icon mapping |
| `src/app/tools/[slug]/page.tsx` | Route component mapping and static params |
| `tests/metadata.test.ts` | 10 tests for parsing, reading, writing, clearing, dates, XMP removal, and change detection |

## Verification

```bash
npm run typecheck
npm test
npm run build
```

Manual checks:

1. Open `/tools/edit-pdf-metadata` and load a PDF exported from a word processor.
2. Confirm the title, author, subject, keywords, creator, and producer match the file’s properties.
3. Change the title and author, then save. Open the result and confirm the new values.
4. Clear the author and save. Confirm the field is gone rather than unchanged.
5. Add keywords with commas and semicolons, including a duplicate. Confirm the duplicate is removed.
6. Toggle “Update the modification date” off and save. Confirm the old modification date survives.
7. Toggle it on and save. Confirm the modification date is today.
8. Load a PDF with no metadata. Confirm the fields are empty and the dates show “Not set”.
9. Load a password-protected PDF. Confirm a readable error appears and no task is charged.
10. On a phone-width viewport: the title helper button stacks below the input, the date panel is one
    column, and the run bar stays reachable.
11. Open the result inspector and page through the file: page content is unchanged.

## Limitations and trade-offs

- **Info dictionary only.** XMP-only fields are not parsed; the XMP stream is removed on save.
- **Not encryption or redaction.** Metadata is easy to change and easy to remove. It is not an identity
  check, and it does not hide visible content.
- **Signatures break.** Editing metadata changes the file bytes, so a digital signature on the source is
  invalidated. Sign after the metadata is final.
- **Encrypted PDFs are rejected.** Remove the password in the app that created the file first.
- **Dates are partially editable.** Creation date is preserved; modification date can be stamped with the
  current time or left alone. Arbitrary backdating is not offered.
- **One file at a time.** For batch edits, a command-line tool such as ExifTool is a better fit.
- **Reader caches.** Some viewers cache document properties or previews. Reopen the file before assuming
  the save failed.
- **Empty values are written as empty.** A cleared field may still appear as a blank row in some readers,
  depending on how they display the Info dictionary.
