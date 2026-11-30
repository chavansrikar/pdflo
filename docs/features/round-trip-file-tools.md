# Round-trip file tools: images, CSV, and visual stamps

Branch: `feature/round-trip-file-tools`

Four free, client-side tools extend the toolkit beyond PDF-in/PDF-out workflows. All of them keep
document bytes in the browser tab: there is no upload endpoint, account, or quota.

## Extract images from PDF

`src/components/tools/ExtractImagesTool.tsx` + `src/lib/pdf/extract-images.ts`

- Slug: `extract-images-from-pdf`, category: convert.
- Reads the page operator list with `getOperatorList()`, resolves image XObjects through
  `page.objs`, and converts pixel data (including `ImageBitmap`, RGBA, RGB, and packed 1-bit
  grayscale) to PNG or JPEG with a canvas.
- Dedupes objects per page and caps work at 100 pages / 40 images per page / 24 megapixels per
  image. Tiled and repeated images are visited once, not reassembled.
- If a page has no extractable image, the whole page is rendered at a bounded DPI so every page
  contributes something to the ZIP.
- Honest limits: tiled, masked, and CMYK images may be split into several files or skipped; JPEG
  output flattens transparency onto white. Results are zipped with the shared JSZip helper.

## PDF to CSV

`src/components/tools/PdfToCsvTool.tsx` + `src/lib/pdf/csv-table.ts` + `src/lib/csv.ts`

- Slug: `pdf-to-csv`, category: convert.
- `extractPdfText` confirms a real text layer and supplies a single-column fallback. `extractPdfTable`
  reads positioned pdf.js text items, clusters them into visual rows, votes on repeated column gaps,
  and splits each row into cells.
- `toCsv` is a pure RFC 4180 serializer: comma-separated fields, CRLF records, doubled quotes, and
  quoting of fields with commas, quotes, CR, or LF. It has unit tests in `tests/csv.test.ts`.
- Text-first, not Excel: merged cells, graphics-only tables, and exact layout are not recovered.
  The UI recommends Make PDF searchable for scans.

## Add image to PDF

`src/components/tools/AddImageTool.tsx` + `src/lib/pdf/stamp.ts`

- Slug: `add-image-to-pdf`, category: edit.
- Accepts PNG, JPEG, and WebP. The shared `decodeImageFile` normalizes EXIF orientation and converts
  WebP to JPEG through a canvas because pdf-lib has no WebP support.
- Pages are chosen with a simple range input (blank means every page). Placement is a corner preset
  or explicit x/y points from the bottom-left; width and opacity are sliders.
- The image is embedded with pdf-lib's `embedPng` / `embedJpg` into a new copy of the PDF.
- Disclosed in the tool UI, guide, and result note: this is a visual stamp, not a certified
  signature, and carries no identity check, certificate, or audit trail.

## CSV to PDF

`src/components/tools/CsvToPdfTool.tsx` + `src/lib/pdf/csv-table.ts` + `src/lib/csv.ts`

- Slug: `csv-to-pdf`, category: convert.
- `parseCsv` is a pure RFC 4180 reader: quoted commas and embedded newlines, doubled quotes, CRLF/LF,
  and an optional UTF-8 BOM. It is unit-tested alongside `toCsv`.
- `csvToPdf` draws a paginated table with the Helvetica standard font on A4 or Letter, honors margins,
  measures proportional column widths, truncates long cells with "...", and can repeat a bold header
  row on every page.
- Text-first, not Excel: no formulas, styles, charts, or merged cells are interpreted.

## Discoverability

- Four aliases in `TOOL_ALIASES`: "Pull out embedded images", "Extract tables as CSV", "Stamp a photo
  or logo", and "Print a CSV as PDF". All four slugs are also in `NEW_TOOL_SLUGS`.
- Each tool has three steps, at least three FAQs, keywords, an existing icon, and three related
  slugs that all resolve in the registry.

## Verification

- `npm run typecheck` and `npm test` must pass on the branch.
- No new dependencies were added; pdf.js, pdf-lib, JSZip, and the existing UI components are reused.
