export type ToolAlternative = {
  name: string;
  note: string;
  href?: string;
};

export type ToolExtra = {
  advanced: Array<{ title: string; body: string }>;
  alternatives: ToolAlternative[];
};

/**
 * Long-form guidance shown below every tool. Keep this honest: mention the
 * limits of the in-browser approach and the cases where another route is a
 * better fit. It also gives each tool page genuinely useful, unique copy
 * rather than the same FAQ repeated on every tool page.
 */
export const TOOL_EXTRAS: Record<string, ToolExtra> = {
  'merge-pdf': {
    advanced: [
      {
        title: 'Clean before you combine',
        body: 'Merge keeps pages as they are, including blank scans and wrong-way-up pages. Run Clean PDF or Delete pages first if the source files are messy.',
      },
      {
        title: 'Order matters more than names',
        body: 'Drag files into the reading order you want. Prefixes like 01-, 02- are useful on disk, but the tool follows the list on screen, not the filenames.',
      },
      {
        title: 'Keep a master copy',
        body: 'Interactive forms, bookmarks, and digital signatures may not survive a merge. Archive the originals before combining anything legally important.',
      },
    ],
    alternatives: [
      { name: 'Split PDF', note: 'If you only need a few pages from each file, extract those pages first.', href: '/tools/split-pdf' },
      { name: 'Organize PDF', note: 'Reorder, rotate, or remove pages inside one document before merging.', href: '/tools/organize-pdf' },
      { name: 'Desktop route', note: 'macOS Preview and Windows PDF apps can also combine files, but they usually copy rather than stream them.' },
    ],
  },
  'split-pdf': {
    advanced: [
      {
        title: 'Ranges beat fixed chunks',
        body: 'Custom ranges let one run produce chapter files, an invoice, and an appendix in exactly the order you type.',
      },
      {
        title: 'Choose packaging deliberately',
        body: 'Individual downloads are easier on mobile; ZIP is tidier on desktop. Both contain identical files, so pick whichever your browser handles better.',
      },
      {
        title: 'Duplicate pages are removed',
        body: 'Overlapping ranges such as 1-3, 3-5 keep page 3 only once. That is intentional, so a typo does not create repeated pages.',
      },
    ],
    alternatives: [
      { name: 'Extract pages', note: 'When you need one new PDF instead of many files.', href: '/tools/extract-pdf-pages' },
      { name: 'Delete pages', note: 'When the goal is to remove a few pages and keep one document.', href: '/tools/delete-pdf-pages' },
      { name: 'Organize PDF', note: 'Reorder and rotate pages without breaking the file apart.', href: '/tools/organize-pdf' },
    ],
  },
  'organize-pdf': {
    advanced: [
      {
        title: 'Previews are local and capped',
        body: 'The first 150 pages are rendered with pdf.js so the tab stays responsive. Reordering, rotating, and removing still cover the entire document.',
      },
      {
        title: 'Drag on desktop, arrows on mobile',
        body: 'Both change the same page order. The arrow buttons are deliberate: they are easier to hit precisely on a phone than a long drag.',
      },
      {
        title: 'Rotation is non-destructive',
        body: 'Rotating a page changes its display angle, not the pixels. You can rotate again or reset without losing quality.',
      },
    ],
    alternatives: [
      { name: 'Rotate PDF', note: 'A focused page-angle fixer when order is already correct.', href: '/tools/rotate-pdf' },
      { name: 'Delete pages', note: 'Type page ranges instead of tapping tiles one by one.', href: '/tools/delete-pdf-pages' },
      { name: 'Split PDF', note: 'Break a very large document into manageable parts first.', href: '/tools/split-pdf' },
    ],
  },
  'add-page-numbers-to-pdf': {
    advanced: [
      {
        title: 'Skip the cover, keep the count',
        body: 'Turn on “Skip the first page” and set the starting number to 1 if the cover should not be numbered but page two should read as page one.',
      },
      {
        title: 'Match an existing document',
        body: 'Use the same corner, text size, and colour as the rest of the document. “Page {n} of {total}” is clearer for printed packs than a bare number.',
      },
      {
        title: 'Stamp before you merge',
        body: 'Number each section first when sections use different numbering schemes, then merge the numbered files.',
      },
    ],
    alternatives: [
      { name: 'Header & footer', note: 'Add a title, date, or confidentiality note alongside page numbers.', href: '/tools/add-header-footer-to-pdf' },
      { name: 'Watermark', note: 'A diagonal mark is better for “DRAFT” or “CONFIDENTIAL” than a corner number.', href: '/tools/watermark-pdf' },
      { name: 'Desktop route', note: 'Word and LibreOffice can number exported pages, but they cannot fix a PDF that already exists.' },
    ],
  },
  'watermark-pdf': {
    advanced: [
      {
        title: 'Lower opacity for readability',
        body: 'A 10–20% mark is visible without making the page hard to read. Solid stamps are better for drafts that should be obviously unfinished.',
      },
      {
        title: 'Limit it to the pages that matter',
        body: 'Use “First page only” for a cover warning, or choose a page range when only an appendix is sensitive.',
      },
      {
        title: 'Watermarks are not redaction',
        body: 'Text underneath a watermark is still selectable. Use real redaction software if you need to remove information permanently.',
      },
    ],
    alternatives: [
      { name: 'Header & footer', note: 'Small, professional text in the margin instead of a diagonal stamp.', href: '/tools/add-header-footer-to-pdf' },
      { name: 'Clean PDF', note: 'Strip hidden metadata and annotations before sharing the marked file.', href: '/tools/clean-pdf' },
      { name: 'Sign PDF', note: 'Add a signature or initials when approval is the real goal.', href: '/tools/sign-pdf' },
    ],
  },
  'jpg-to-pdf': {
    advanced: [
      {
        title: 'One page per image, by default',
        body: 'Each image becomes its own page, which is what receipts, whiteboard photos, and scanned contracts usually need.',
      },
      {
        title: 'Choose a page size that matches output',
        body: 'A4 and Letter are best for printing. “Fit to image” avoids margins when the PDF will be read on screen.',
      },
      {
        title: 'Compress after combining',
        body: 'Photos make heavy PDFs. Run Compress PDF afterwards; it can dramatically reduce size without changing the page count.',
      },
    ],
    alternatives: [
      { name: 'Compress PDF', note: 'Shrink a photo-heavy PDF before emailing it.', href: '/tools/compress-pdf' },
      { name: 'PDF to JPG', note: 'The reverse trip, useful for slides, previews, and thumbnails.', href: '/tools/pdf-to-jpg' },
      { name: 'Phone scanner', note: 'iOS Notes and Google Drive can scan paper directly to PDF if the source is not digital yet.' },
    ],
  },
  'pdf-to-jpg': {
    advanced: [
      {
        title: 'Pick resolution for the destination',
        body: '72–96 DPI is fine for screen previews. Use 150+ DPI for slides or print, and expect larger files.',
      },
      {
        title: 'WebP saves space',
        body: 'WebP is usually smaller than PNG for screenshots and scans while keeping good quality. JPEG remains the most compatible choice for photos.',
      },
      {
        title: 'Export only the pages you need',
        body: 'A page range keeps a 200-page catalogue from becoming 200 downloads. Use the packaging choice to match your device.',
      },
    ],
    alternatives: [
      { name: 'PDF to text', note: 'When you need selectable words, not pixels.', href: '/tools/pdf-to-text' },
      { name: 'PDF to Word', note: 'When the result needs to be edited, not embedded.', href: '/tools/pdf-to-word' },
      { name: 'Screenshot tool', note: 'For one quick page, your OS screenshot is faster than a full export.' },
    ],
  },
  'compress-pdf': {
    advanced: [
      {
        title: 'Compression trades quality for size',
        body: 'Heavy compression rasterizes complex pages. Text may look softer. Keep the original if the file is for print or archival use.',
      },
      {
        title: 'Try the middle setting first',
        body: 'Balanced is usually enough for email and web forms. Only go stronger when a portal rejects the file size.',
      },
      {
        title: 'Remove pages before compressing',
        body: 'Deleting blank or duplicate pages is free size savings with no quality loss. Do that first when the document allows it.',
      },
    ],
    alternatives: [
      { name: 'Delete pages', note: 'Drop blank scans and duplicates before re-encoding anything.', href: '/tools/delete-pdf-pages' },
      { name: 'Clean PDF', note: 'Strip metadata, attachments, and annotations for a smaller, safer share.', href: '/tools/clean-pdf' },
      { name: 'Ghostscript', note: 'A command-line route for batch jobs, if you are comfortable with a terminal.' },
    ],
  },
  'rotate-pdf': {
    advanced: [
      {
        title: 'Rotation adds to the existing angle',
        body: 'A page already stored at 90° plus a 90° rotation becomes 180°. If a page looks wrong after one pass, rotate it again rather than assuming a bug.',
      },
      {
        title: 'Fix only the odd pages',
        body: 'Scanned duplex documents often have every second page upside down. Choose specific pages or ranges instead of rotating the whole file.',
      },
      {
        title: 'No re-encoding',
        body: 'Only the page rotation flag changes. Text stays selectable and images keep their original quality.',
      },
    ],
    alternatives: [
      { name: 'Organize PDF', note: 'Rotate individual tiles visually while reordering pages.', href: '/tools/organize-pdf' },
      { name: 'Crop PDF', note: 'Trim the black scanner edge that often comes with sideways scans.', href: '/tools/crop-pdf' },
      { name: 'Rescan', note: 'If the source is badly skewed, a fresh scan with auto-straighten may beat rotating the result.' },
    ],
  },
  'extract-pdf-pages': {
    advanced: [
      {
        title: 'Order follows your input',
        body: 'Typing 5-7, 1-2 produces those pages in that order. It is a quick way to build a handout without a separate organizer.',
      },
      {
        title: 'One clean output',
        body: 'Extract creates a single new PDF. If you need every range as its own file, use Split PDF instead.',
      },
      {
        title: 'Pages are copied, not re-rendered',
        body: 'Page size, rotation, and visible content stay as they were. Links and forms may be dropped because they can point outside the extract.',
      },
    ],
    alternatives: [
      { name: 'Split PDF', note: 'Produce several files or a ZIP from the same source.', href: '/tools/split-pdf' },
      { name: 'Delete pages', note: 'Keep one document and remove what you do not need.', href: '/tools/delete-pdf-pages' },
      { name: 'Organize PDF', note: 'A visual way to select and reorder pages.', href: '/tools/organize-pdf' },
    ],
  },
  'delete-pdf-pages': {
    advanced: [
      {
        title: 'Ranges are inclusive',
        body: '5-7 removes pages 5, 6, and 7. Combine ranges with commas: 2, 5-7, 12.',
      },
      {
        title: 'The original is untouched',
        body: 'PDFNest writes a new file. Keep the original until you have checked the result, especially if bookmarks or forms matter.',
      },
      {
        title: 'You cannot empty a document',
        body: 'A PDF needs at least one page. The tool refuses to create an empty file instead of producing something broken.',
      },
    ],
    alternatives: [
      { name: 'Extract pages', note: 'Flip the logic and keep only the pages you want.', href: '/tools/extract-pdf-pages' },
      { name: 'Organize PDF', note: 'Remove pages visually with page previews.', href: '/tools/organize-pdf' },
      { name: 'Clean PDF', note: 'Remove annotations and hidden data without removing pages.', href: '/tools/clean-pdf' },
    ],
  },
  'crop-pdf': {
    advanced: [
      {
        title: 'Crop is a view, not a shredder',
        body: 'A CropBox hides the margins from view. Content outside it still exists in the file. Use real redaction if hidden content is sensitive.',
      },
      {
        title: 'Use points for precision',
        body: 'One inch is 72 points and 25.4 mm. Points are the PDF-native unit, so they avoid rounding when you need an exact trim.',
      },
      {
        title: 'One crop for the whole file',
        body: 'Scanner borders are usually consistent. If pages need different crops, split them into separate files first.',
      },
    ],
    alternatives: [
      { name: 'Rotate PDF', note: 'Fix orientation before trimming the edge.', href: '/tools/rotate-pdf' },
      { name: 'Clean PDF', note: 'Strip metadata and hidden annotations after the visual trim.', href: '/tools/clean-pdf' },
      { name: 'Scanner software', note: 'If you still have the paper, rescanning with auto-crop often gives a cleaner result.' },
    ],
  },
  'sign-pdf': {
    advanced: [
      {
        title: 'Draw once, reuse all day',
        body: 'Your signature stays in this tab only. Draw it again after a reload; PDFNest deliberately does not store signature images on disk.',
      },
      {
        title: 'Place it precisely with width and margin',
        body: 'Start with a width around 25–30% of the page and a 5% edge margin. Increase the margin if the signature line sits further inside.',
      },
      {
        title: 'Visual signatures are not certificates',
        body: 'This adds ink to the page. It does not prove who signed or detect later edits. Use a certified e-signature service for contracts that need legal proof.',
      },
    ],
    alternatives: [
      { name: 'Header & footer', note: 'Add “Signed by …” text and a date without drawing a signature.', href: '/tools/add-header-footer-to-pdf' },
      { name: 'Clean PDF', note: 'Remove comments and metadata before sending the signed copy.', href: '/tools/clean-pdf' },
      { name: 'Certified e-signature', note: 'DocuSign, Dropbox Sign, or Adobe Sign when identity and an audit trail are required.' },
    ],
  },
  'add-header-footer-to-pdf': {
    advanced: [
      {
        title: 'Use tokens, not repeated typing',
        body: '{page}, {pages}, {title}, and {date} fill themselves in. A footer like “{title} · {page}/{pages}” is enough for most documents.',
      },
      {
        title: 'Number sections independently',
        body: 'Set a starting number per section before merging. That keeps a chapter’s page numbers aligned with the printed book.',
      },
      {
        title: 'Keep clear of content',
        body: 'Increase the distance from the edge if the source document already has a footer. The text is a new layer and can overlap existing art.',
      },
    ],
    alternatives: [
      { name: 'Page numbers', note: 'A simpler tool when numbering is the only goal.', href: '/tools/add-page-numbers-to-pdf' },
      { name: 'Watermark', note: 'Use a diagonal mark for status labels such as DRAFT.', href: '/tools/watermark-pdf' },
      { name: 'Word processor', note: 'If you still have the source document, add the header there and export once.' },
    ],
  },
  'clean-pdf': {
    advanced: [
      {
        title: 'Cleaning is not redaction',
        body: 'Metadata, comments, attachments, and scripts can be removed. Visible text and images cannot. A black box over text does not delete the text underneath.',
      },
      {
        title: 'Choose extras deliberately',
        body: 'Removing annotations also removes useful review comments. Keep them if the recipient needs the feedback; remove them for a final share.',
      },
      {
        title: 'Check before and after',
        body: 'PDF Quick Check on the home page shows author and producer fields before you clean. Run it again on the result if the file is going somewhere sensitive.',
      },
    ],
    alternatives: [
      { name: 'PDF Quick Check', note: 'Inspect metadata before deciding what to strip.', href: '/#quick-check' },
      { name: 'Crop PDF', note: 'Trim visible scanner borders, with the same caveat about hidden content.', href: '/tools/crop-pdf' },
      { name: 'ExifTool', note: 'A power-user route for deep metadata work across many file types.' },
    ],
  },
  'edit-pdf-metadata': {
    advanced: [
      {
        title: 'Info dictionary versus XMP',
        body: 'PDFs can carry metadata in two places: the classic Info dictionary and an XMP XML stream. Readers disagree about which one wins. This tool rewrites the Info fields and removes the stale XMP stream so one set of values remains.',
      },
      {
        title: 'Metadata is a claim, not proof',
        body: 'A title or author field is not verified. Anyone can type anything, and anyone can remove it again. Do not treat document properties as an identity check or a signature.',
      },
      {
        title: 'Signatures and metadata edits conflict',
        body: 'Changing metadata changes the bytes of the file. A digital signature covers those bytes, so editing a signed PDF invalidates the signature. Sign last, after the metadata is final.',
      },
      {
        title: 'Useful for accessibility and filing',
        body: 'A clear title and subject make browser tabs, search results, and document libraries easier to scan. Keywords help local search and records systems; they do not improve ranking on the web by themselves.',
      },
    ],
    alternatives: [
      { name: 'Clean PDF', note: 'Strip metadata plus comments, attachments, scripts, and bookmarks.', href: '/tools/clean-pdf' },
      { name: 'PDF Quick Check', note: 'Inspect author and producer fields without changing anything.', href: '/#quick-check' },
      { name: 'ExifTool', note: 'A command-line route for batch metadata edits across PDFs and other formats.' },
    ],
  },
  'pdf-to-text': {
    advanced: [
      {
        title: 'Page markers help long documents',
        body: 'Turn them on when you need to cite a source. Turn them off when the text will be pasted into a clean document.',
      },
      {
        title: 'Markdown is intentionally simple',
        body: 'Headings and line breaks are approximated. Complex tables and multi-column layouts may read in an unexpected order.',
      },
      {
        title: 'Scans need OCR first',
        body: 'If the PDF is a picture of text, extraction will be empty. PDFNest does not upload documents to a remote OCR service.',
      },
    ],
    alternatives: [
      { name: 'PDF to Word', note: 'Keep paragraphs and page breaks in an editable .docx.', href: '/tools/pdf-to-word' },
      { name: 'Copy from the viewer', note: 'For a sentence or two, selecting directly in a PDF reader is faster.' },
      { name: 'OCR tool', note: 'Use a local OCR app such as Tesseract or your scanner software for image-only PDFs.' },
    ],
  },
  'pdf-to-word': {
    advanced: [
      {
        title: 'Text-first is a deliberate trade-off',
        body: 'Paragraphs and page breaks survive; exact columns, fonts, tables, and images may not. That is what keeps the conversion local and instant.',
      },
      {
        title: 'Keep page breaks for review',
        body: 'They make it easier to compare the .docx against the PDF. Turn them off when you want the text to reflow naturally.',
      },
      {
        title: 'Expect cleanup, not magic',
        body: 'Budget a few minutes for headings and spacing. For simple reports and letters, the result is often close. For magazine layouts, it is a starting point.',
      },
    ],
    alternatives: [
      { name: 'PDF to text', note: 'Faster when you only need words, not a document.', href: '/tools/pdf-to-text' },
      { name: 'PDF to JPG', note: 'Preserve the exact visual layout as images.', href: '/tools/pdf-to-jpg' },
      { name: 'Desktop converter', note: 'Adobe Acrobat or LibreOffice can attempt layout-preserving conversion, usually with a larger install.' },
    ],
  },
  'docx-to-pdf': {
    advanced: [
      {
        title: 'Text first, layout second',
        body: 'This converter rebuilds headings, paragraphs, lists, and simple tables. It does not reproduce images, columns, exact fonts, or page art. That keeps it local and instant.',
      },
      {
        title: 'Use clean Word structure',
        body: 'Real headings and list styles produce a more readable PDF than manual spacing. Apply Heading 1 and Heading 2 in Word before converting.',
      },
      {
        title: 'Check the page setup',
        body: 'Match the paper size to where the PDF will be read or printed. A slightly larger margin makes long documents easier to read.',
      },
    ],
    alternatives: [
      { name: 'Word or Google Docs', note: 'Use the built-in export when exact layout and images matter.', href: 'https://www.google.com/docs' },
      { name: 'PDF to Word', note: 'Going the other way? Turn PDF text into an editable .docx.', href: '/tools/pdf-to-word' },
      { name: 'Print to PDF', note: 'Your operating system can print a .docx to PDF with full visual fidelity.' },
    ],
  },
  'n-up-pdf': {
    advanced: [
      {
        title: 'Choose the grid for the reading distance',
        body: '2-up is comfortable for handouts and contracts. 4-up suits lecture notes and reference sheets. 6-up and 9-up are best for checklists you will read up close, not for dense body text.',
      },
      {
        title: 'Portrait and landscape change the grid',
        body: 'Portrait 2-up stacks pages vertically; landscape 2-up places them side by side. The sheet preview shows the exact arrangement before you run it.',
      },
      {
        title: 'Fix order and rotation first',
        body: 'N-up preserves the document’s page order and page rotation. Use Organize or Rotate first if pages are out of order or sideways; the layout will then be print-ready in one pass.',
      },
      {
        title: 'Embedded, not screenshotted',
        body: 'Pages are embedded as PDF content, so text stays sharp and the output is usually much smaller than a JPG-based handout. Links and form fields still do not carry over.',
      },
    ],
    alternatives: [
      { name: 'Organize PDF', note: 'Reorder, rotate, or remove pages before building the handout.', href: '/tools/organize-pdf' },
      { name: 'Rotate PDF', note: 'Fix sideways scans in one pass when the order is already correct.', href: '/tools/rotate-pdf' },
      { name: 'Printer driver', note: 'Most desktop print dialogs offer “pages per sheet”. Use this tool when you need a saved PDF or a phone-friendly workflow.' },
    ],
  },
  'resize-pdf': {
    advanced: [
      {
        title: 'Fit is the safe default',
        body: 'Fit keeps proportions and centers the page inside the margin. Stretch fills the target exactly, which is useful for fixed-size forms but visibly distorts photos and wide tables.',
      },
      {
        title: 'Match the first page for mixed documents',
        body: 'If a scan mixes A4 and Letter, “Match first page” makes every page follow the first one. It is the least surprising choice when the original size is already correct for the destination.',
      },
      {
        title: 'Leave room for the printer',
        body: 'Most printers cannot print to the physical edge. A 12–24 pt margin avoids clipped headers and footers without wasting much space.',
      },
      {
        title: 'Resize before N-up or booklets',
        body: 'A consistent source size makes the grid cells and handout previews predictable. Resize first, then use N-up or Organize for the final layout.',
      },
    ],
    alternatives: [
      { name: 'Crop PDF', note: 'Trim scanner borders instead of scaling the whole page.', href: '/tools/crop-pdf' },
      { name: 'N-up PDF', note: 'Put several pages on one printed sheet after resizing.', href: '/tools/n-up-pdf' },
      { name: 'Printer dialog', note: 'A desktop print dialog can scale to paper size for a one-off print, but it does not save a resized PDF.' },
    ],
  },
  'repair-pdf': {
    advanced: [
      {
        title: 'Repair rebuilds the index',
        body: 'A tolerant read plus a fresh cross-reference table fixes a broken index and minor object errors. The pages that remain are re-saved in a clean structure.',
      },
      {
        title: 'Missing pages stay missing',
        body: 'Repair cannot recreate content that was never saved or was cut off. If pages are absent after a successful rebuild, they were not in the source.',
      },
      {
        title: 'Unlock first, then repair',
        body: 'Encrypted files must be unlocked before they can be read. Repair does not bypass a password.',
      },
    ],
    alternatives: [
      { name: 'Unlock PDF', note: 'Remove a known password so the file can be read and rebuilt.', href: '/tools/unlock-pdf' },
      { name: 'Clean PDF', note: 'Strip metadata and stray annotations from a file that already opens.', href: '/tools/clean-pdf' },
      { name: 'Desktop recovery tools', note: 'Adobe Acrobat, qpdf, and dedicated recovery tools can attempt deeper reconstruction than a browser parser.' },
    ],
  },
  'flatten-pdf': {
    advanced: [
      {
        title: 'Fill the fields first',
        body: 'Flattening merges form appearances and annotations into the page, so fields stop being editable after export. Complete and save the form before you flatten it.',
      },
      {
        title: 'Text becomes pixels',
        body: 'Pages are rasterized at the chosen DPI, which removes selectable text. Run Make PDF Searchable afterwards if the copy needs a text layer.',
      },
      {
        title: 'Match DPI to the copy',
        body: '150 DPI is enough for screen review and office printing; 220 DPI holds up better on small text but makes a larger file.',
      },
    ],
    alternatives: [
      { name: 'Compress PDF', note: 'A smaller file that keeps text selectable.', href: '/tools/compress-pdf' },
      { name: 'Protect PDF', note: 'Restrict editing without turning the pages into images.', href: '/tools/protect-pdf' },
      { name: 'Make PDF Searchable', note: 'Add a text layer back to a flattened copy.', href: '/tools/make-pdf-searchable' },
    ],
  },
  'pdf-to-pdfa': {
    advanced: [
      {
        title: 'A profile, not a certificate',
        body: 'The converter adds an sRGB output intent, archival XMP metadata, and a document identifier. That is an archival-oriented rebuild, not proof that a validator will pass it.',
      },
      {
        title: 'Fonts are not embedded',
        body: 'Fonts, transparency, scripts, and external references are not repaired by the conversion. A strict checker may still reject files that use them.',
      },
      {
        title: 'Validate before replacing the archive',
        body: 'Run the result through your archive’s PDF/A validator and keep both files until it passes. The original remains the safer record if validation fails.',
      },
    ],
    alternatives: [
      { name: 'Flatten PDF', note: 'Rasterizing can remove transparency, but it also removes selectable text.', href: '/tools/flatten-pdf' },
      { name: 'Compress PDF', note: 'Shrink a large source first, then check that compression does not conflict with archive rules.', href: '/tools/compress-pdf' },
      { name: 'Adobe Acrobat', note: 'Acrobat Pro offers a fuller PDF/A conversion and a Preflight validator.' },
    ],
  },
  'redact-pdf': {
    advanced: [
      {
        title: 'Only marked pages are rasterized',
        body: 'Pages with redaction boxes are rebuilt as images without the covered area. Pages with no boxes are copied as they are and keep their text layer.',
      },
      {
        title: 'Covered text is gone',
        body: 'The page is rendered, then the box is painted over the pixels before the image is saved, so the covered text cannot be selected, copied, or recovered.',
      },
      {
        title: 'Search the output before sharing',
        body: 'Keep the original separately and search the download for the removed words. Redaction is permanent, and the original still contains the sensitive text.',
      },
    ],
    alternatives: [
      { name: 'Crop PDF', note: 'Crop only hides margins; text outside the visible area stays in the file.', href: '/tools/crop-pdf' },
      { name: 'Clean PDF', note: 'Remove metadata and comments, not visible page content.', href: '/tools/clean-pdf' },
      { name: 'Make PDF Searchable', note: 'OCR the redacted pages if the image-only output needs searchable text.', href: '/tools/make-pdf-searchable' },
    ],
  },
  'edit-pdf': {
    advanced: [
      {
        title: 'Text edits cover and retype',
        body: 'Double-click a line, type the replacement, and the editor covers the original with a clean patch in a standard font. The original text can remain extractable underneath, so use Redact PDF — not this editor — for anything secret.',
      },
      {
        title: 'Best on born-digital PDFs',
        body: 'Pages with a real text layer edit cleanly. Scanned pages have no text to click: use Make PDF Searchable (OCR) first, then come back. Rotated pages and multi-column layouts can misplace patches, so proofread the download.',
      },
      {
        title: 'Signatures do not survive edits',
        body: 'Changing page content invalidates any digital signature on the file. Sign after editing, and keep the original if you need the signed version.',
      },
    ],
    alternatives: [
      { name: 'Fill PDF Forms', note: 'Typed answers belong in the form fields when the PDF has them — no covering needed.', href: '/tools/fill-pdf-forms' },
      { name: 'Annotate PDF', note: 'For review marks and comments instead of replacing text.', href: '/tools/annotate-pdf' },
      { name: 'Desktop editor', note: 'LibreOffice Draw or Acrobat reflow real text, but they upload or install software; this editor covers and retypes locally.' },
    ],
  },
  'annotate-pdf': {
    advanced: [
      {
        title: 'Marks are burned into the page',
        body: 'Highlights, rectangles, freehand strokes, and notes are drawn into the page content. They are not comment objects, so a reader cannot move or delete them.',
      },
      {
        title: 'Percentage positions scale',
        body: 'Marks use page percentages rather than fixed pixels, so the same position works on portrait and landscape pages of different sizes.',
      },
      {
        title: 'Notes are plain text',
        body: 'Text notes use the bundled Noto Sans and keep manual line breaks. Long lines do not wrap, so break them yourself.',
      },
    ],
    alternatives: [
      { name: 'Sign PDF', note: 'Add a signature once the review marks are final.', href: '/tools/sign-pdf' },
      { name: 'Fill PDF Forms', note: 'Put answers in form fields instead of covering the page with notes.', href: '/tools/fill-pdf-forms' },
      { name: 'Preview or Acrobat', note: 'Use a desktop reader if the comments must stay editable after sharing.' },
    ],
  },
  'protect-pdf': {
    advanced: [
      {
        title: 'Permissions are advisory',
        body: 'Printing, copying, and editing flags are requests that many readers honour. They cannot stop screenshots, camera photos, or a reader that ignores permissions.',
      },
      {
        title: 'No password recovery',
        body: 'PDFNest does not store the open password, so a lost password means a file nobody can open. Save it in a password manager before sharing.',
      },
      {
        title: 'Encryption stays in the browser',
        body: 'AES-256 encryption is applied in this tab with @cantoo/pdf-lib. The file and the password are not uploaded.',
      },
    ],
    alternatives: [
      { name: 'Unlock PDF', note: 'Remove protection later if you have the password.', href: '/tools/unlock-pdf' },
      { name: 'Redact PDF', note: 'Permanently remove content that must not be read at all.', href: '/tools/redact-pdf' },
      { name: 'Password manager', note: 'Store the open password before sending the file; there is no recovery route.' },
    ],
  },
  'unlock-pdf': {
    advanced: [
      {
        title: 'The password must already work',
        body: 'The file is opened with the password you enter, then saved without encryption. A wrong password produces an error and no output.',
      },
      {
        title: 'No cracking or guessing',
        body: 'There is no brute force, dictionary attack, or recovery service here. If you cannot open the file, this tool cannot either.',
      },
      {
        title: 'Restrictions are removed too',
        body: 'The unlocked copy has no open password and no permission flags. Protect it again if it still needs limits.',
      },
    ],
    alternatives: [
      { name: 'Protect PDF', note: 'Re-encrypt the copy with a new password and permissions.', href: '/tools/protect-pdf' },
      { name: 'Repair PDF', note: 'Rebuild the unlocked copy if it still has structural errors.', href: '/tools/repair-pdf' },
      { name: 'Document owner', note: 'Ask the owner for the password or an already unlocked copy.' },
    ],
  },
  'pdf-to-excel': {
    advanced: [
      {
        title: 'Columns come from spacing',
        body: 'The converter splits each text line on tabs and runs of two or more spaces. Tables with clear gaps line up better than tightly packed columns.',
      },
      {
        title: 'One sheet per page by default',
        body: 'Each PDF page becomes its own sheet by default; the single-sheet mode stacks pages with page markers.',
      },
      {
        title: 'Values, not formulas',
        body: 'The workbook contains values only. Formulas, merged cells, and detailed formatting are left for you to add in Excel.',
      },
    ],
    alternatives: [
      { name: 'PDF to CSV', note: 'A lighter table output for import elsewhere.', href: '/tools/pdf-to-csv' },
      { name: 'PDF to Word', note: 'Better for prose and page layout than for spreadsheets.', href: '/tools/pdf-to-word' },
      { name: 'Adobe Acrobat', note: 'Acrobat’s export can preserve more table structure, with a paid desktop install.' },
    ],
  },
  'pdf-to-powerpoint': {
    advanced: [
      {
        title: 'Every slide is an image',
        body: 'Each PDF page is rendered and placed on a 16:9 slide as a picture. There are no editable text boxes or shapes in the deck.',
      },
      {
        title: 'Widescreen frames portrait pages',
        body: 'A portrait page is centered inside the widescreen slide, with blank space at the sides. A landscape source fills more of the slide.',
      },
      {
        title: 'Pick DPI for the room',
        body: '150 DPI is sharp enough for most projectors. Use 200 DPI for print or large screens and expect a larger .pptx.',
      },
    ],
    alternatives: [
      { name: 'PDF to JPG', note: 'Export page images without building a deck.', href: '/tools/pdf-to-jpg' },
      { name: 'PDF to Word', note: 'Get editable text instead of slide images.', href: '/tools/pdf-to-word' },
      { name: 'PowerPoint', note: 'Rebuild important slides with real text boxes; the images can serve as backgrounds.' },
    ],
  },
  'excel-to-pdf': {
    advanced: [
      {
        title: 'Formulas show stored values',
        body: 'The converter reads the cached value Excel stored in each cell, not the formula itself. A workbook that was never calculated may show blank or stale cells.',
      },
      {
        title: 'Charts and macros are skipped',
        body: 'Cell values and simple formatting are rendered. Charts, images, pivot tables, and macros are omitted from the PDF.',
      },
      {
        title: 'Wide sheets paginate',
        body: 'Each sheet is laid out as a table and split across pages when it is wide. The first column is repeated in column groups, and headers repeat across pages.',
      },
    ],
    alternatives: [
      { name: 'CSV to PDF', note: 'A simpler route for plain comma-separated data.', href: '/tools/csv-to-pdf' },
      { name: 'PDF to Excel', note: 'The reverse direction when you need the table back.', href: '/tools/pdf-to-excel' },
      { name: 'Excel', note: 'Use Excel’s own export when charts, images, and exact page breaks matter.' },
    ],
  },
  'powerpoint-to-pdf': {
    advanced: [
      {
        title: 'Text boxes and images are read',
        body: 'Slide text, basic shapes, images, and backgrounds are placed on slide-sized pages. Charts, SmartArt, and animations are simplified or left out.',
      },
      {
        title: 'Theme fonts are replaced',
        body: 'The PDF uses bundled Noto Sans, so custom typefaces and exact theme effects will not match the original deck.',
      },
      {
        title: 'The old .ppt format is not read',
        body: 'Save old binary .ppt files as .pptx before converting. The reader only understands the modern Office Open XML format.',
      },
    ],
    alternatives: [
      { name: 'PDF to PowerPoint', note: 'The reverse trip, with each page becoming a slide image.', href: '/tools/pdf-to-powerpoint' },
      { name: 'PDF to Word', note: 'Extract the words from a PDF deck when you need editable text, not slide layout.', href: '/tools/pdf-to-word' },
      { name: 'PowerPoint', note: 'Use Save as PDF in PowerPoint when charts, SmartArt, and theme fonts must be preserved.' },
    ],
  },
  'html-to-pdf': {
    advanced: [
      {
        title: 'Markup is simplified first',
        body: 'Headings, paragraphs, lists, tables, and basic inline styles are laid out. Flexbox, grid, web fonts, and scripts are simplified or ignored.',
      },
      {
        title: 'Remote assets are not fetched',
        body: 'External stylesheets, fonts, and images are not downloaded. Data-URL images are embedded; other image sources are omitted.',
      },
      {
        title: 'Paste, do not point at a URL',
        body: 'The tool does not open a live web address. Save the page as HTML and paste the markup, or add assets as data URLs.',
      },
    ],
    alternatives: [
      { name: 'Markdown to PDF', note: 'A simpler source format for documentation and notes.', href: '/tools/markdown-to-pdf' },
      { name: 'Text to PDF', note: 'Plain text when no markup is needed.', href: '/tools/text-to-pdf' },
      { name: 'Browser print', note: 'Print a live page to PDF from the browser, which does load its CSS, fonts, and images.' },
    ],
  },
  'text-to-pdf': {
    advanced: [
      {
        title: 'Line breaks are preserved',
        body: 'Manual line breaks and blank lines survive, and long lines wrap at the margin. Indentation at the start of a source line is kept where it fits.',
      },
      {
        title: 'Markdown is not interpreted',
        body: 'Asterisks, hashes, and pipe tables stay as typed. Use Markdown to PDF if the text should become headings and lists.',
      },
      {
        title: 'Type size changes pagination',
        body: '9 pt fits more words per page, 11 pt is comfortable, and 13 pt suits large print or short notices. The margins stay fixed at 56 pt.',
      },
    ],
    alternatives: [
      { name: 'Markdown to PDF', note: 'Add headings, lists, emphasis, and tables.', href: '/tools/markdown-to-pdf' },
      { name: 'HTML to PDF', note: 'Use markup when colours and layout matter.', href: '/tools/html-to-pdf' },
      { name: 'Text editor print', note: 'Your editor can print plain text, but it offers less control over margins and type size.' },
    ],
  },
  'markdown-to-pdf': {
    advanced: [
      {
        title: 'GitHub-flavoured Markdown is supported',
        body: 'Headings, lists, tables, emphasis, links, blockquotes, and fenced code blocks render through marked and the local HTML layout engine.',
      },
      {
        title: 'Raw HTML is simplified',
        body: 'Inline HTML is parsed with the basic layout engine, and scripts and styles are ignored. Remote images are never fetched, so only data-URL images appear.',
      },
      {
        title: 'No table of contents is added',
        body: 'Headings look like headings, but the converter does not build a table of contents or PDF bookmarks. Add a contents section by hand if the document needs one.',
      },
    ],
    alternatives: [
      { name: 'HTML to PDF', note: 'Use HTML when you need more control over layout and styling.', href: '/tools/html-to-pdf' },
      { name: 'Text to PDF', note: 'Plain text with no Markdown styling.', href: '/tools/text-to-pdf' },
      { name: 'Pandoc', note: 'A command-line route for a table of contents, LaTeX, and more output control.' },
    ],
  },
  'scan-to-pdf': {
    advanced: [
      {
        title: 'Cleanup is local and optional',
        body: 'The enhance step turns each photo greyscale and lifts contrast in the browser. Leave it off if colour matters; the original files are not changed.',
      },
      {
        title: 'Rotate and reorder before export',
        body: 'Each image can be rotated in 90-degree steps and moved in the page order. Rotation changes the PDF placement, not the source photo.',
      },
      {
        title: 'This is not OCR',
        body: 'The output pages are images with no text layer. Run Make PDF Searchable afterwards if the scan needs to be selectable or searchable.',
      },
    ],
    alternatives: [
      { name: 'Make PDF Searchable', note: 'Add an OCR text layer to the finished scan.', href: '/tools/make-pdf-searchable' },
      { name: 'JPG to PDF', note: 'A simpler image-to-PDF route without cleanup and camera options.', href: '/tools/jpg-to-pdf' },
      { name: 'Phone scanner app', note: 'iOS Notes, Google Drive, or a scanner app can capture and OCR in one pass.' },
    ],
  },
};

export function getToolExtra(slug: string): ToolExtra | null {
  return TOOL_EXTRAS[slug] ?? null;
}
