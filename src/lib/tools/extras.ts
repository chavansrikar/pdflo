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
  'make-pdf-searchable': {
    advanced: [
      {
        title: 'The original image is untouched',
        body: 'The recognised words are added as invisible text over the existing page image. The scan looks exactly as it did; only its searchability changes.',
      },
      {
        title: 'English, Latin text works best',
        body: 'The bundled OCR model is English. Latin text recognises reliably; other scripts are not supported yet, so search results for them will be sparse.',
      },
      {
        title: 'Proofread the recognised text',
        body: 'OCR can misread low-contrast or skewed scans. Open the result and choose Edit to correct a visible line, or use PDF to Text for a plain-text copy to check.',
      },
    ],
    alternatives: [
      { name: 'PDF to Text', note: 'Extract the same words as a plain text file instead of a searchable PDF.', href: '/tools/pdf-to-text' },
      { name: 'Edit PDF', note: 'Correct recognised lines on the page in the built-in editor.', href: '/tools/edit-pdf' },
      { name: 'Scanner software', note: 'A scanner app with OCR can add a text layer at capture time.' },
    ],
  },
  'extract-images-from-pdf': {
    advanced: [
      {
        title: 'Extraction is best-effort',
        body: 'PDFNest reads the embedded image objects from the file. Tiled, masked, or CMYK images can be reassembled into several files or skipped, so do not rely on it recovering every picture exactly as inserted.',
      },
      {
        title: 'PNG for sharpness, JPEG for size',
        body: 'PNG keeps sharp edges and transparency but makes larger files. JPEG is smaller for photos, but transparency is lost and a white background is used.',
      },
      {
        title: 'Pages without extractable images are rendered',
        body: 'When a page holds no image that can be pulled out directly, PDFNest renders that page as an image instead. That fallback keeps every selected page represented in the ZIP.',
      },
    ],
    alternatives: [
      { name: 'PDF to JPG', note: 'Render whole pages as images when the embedded objects will not come out cleanly.', href: '/tools/pdf-to-jpg' },
      { name: 'Add Image to PDF', note: 'Put one of the extracted images back onto a page as a stamp.', href: '/tools/add-image-to-pdf' },
      { name: 'Compress PDF', note: 'Shrink the source PDF itself if the goal is a smaller file, not the pictures.', href: '/tools/compress-pdf' },
    ],
  },
  'pdf-to-csv': {
    advanced: [
      {
        title: 'A text layer is required',
        body: 'This converter reads selectable text and groups it into rows and columns. A scan without a text layer produces no rows — run Make PDF Searchable first, then convert the searchable copy.',
      },
      {
        title: 'Clear spacing converts best',
        body: 'Columns are inferred from gaps between positioned words. When the text layer has no reliable gaps, the tool falls back to one value per line rather than guessing.',
      },
      {
        title: 'Quoting follows RFC 4180',
        body: 'Fields containing commas, quotes, or line breaks are quoted, and internal quotes are doubled, so spreadsheet apps read the rows back correctly.',
      },
    ],
    alternatives: [
      { name: 'PDF to Excel', note: 'The same table as a workbook with one sheet per page.', href: '/tools/pdf-to-excel' },
      { name: 'CSV to PDF', note: 'The reverse trip, turning a CSV back into a printable table.', href: '/tools/csv-to-pdf' },
      { name: 'PDF to Text', note: 'Plain lines of text when row and column structure does not matter.', href: '/tools/pdf-to-text' },
    ],
  },
  'csv-to-pdf': {
    advanced: [
      {
        title: 'Quoted values are parsed properly',
        body: 'The parser follows RFC 4180: quoted commas and newlines stay inside their cell, and doubled quotes are unescaped. Plain comma-splitting would break on both.',
      },
      {
        title: 'Long cells are truncated',
        body: 'Cells that do not fit the page are cut short with “…”. Use a smaller text size or wider page, and keep the CSV as the source of truth for the full values.',
      },
      {
        title: 'Values only, no spreadsheet styling',
        body: 'The table is drawn as plain text in a standard font. Formulas, colours, charts, and merged cells are not interpreted — for those, export from a spreadsheet app instead.',
      },
    ],
    alternatives: [
      { name: 'Excel to PDF', note: 'A fuller route when the source is a workbook with formatting.', href: '/tools/excel-to-pdf' },
      { name: 'PDF to CSV', note: 'Turn a PDF table back into CSV when the direction reverses.', href: '/tools/pdf-to-csv' },
      { name: 'Text to PDF', note: 'Plain text layout when no table structure is needed.', href: '/tools/text-to-pdf' },
    ],
  },
  'jpeg-to-jpg': {
    advanced: [
      {
        title: 'Same format, shorter name',
        body: 'JPEG and JPG are the same image format; only the extension differs. If the name is your only problem, renaming the file on your device achieves the same result without re-encoding.',
      },
      {
        title: 'Re-encoding costs a little quality',
        body: 'This tool decodes and re-encodes the pixels at the quality you choose, so a small amount of detail can be lost. Use the high end of the slider, or keep the original file.',
      },
      {
        title: 'Batches come back as a ZIP',
        body: 'Each image is handled separately in the order added. With more than one file the results are bundled locally into a ZIP with .jpg names.',
      },
    ],
    alternatives: [
      { name: 'PNG to JPG', note: 'A different source format arriving at the same JPG output.', href: '/tools/png-to-jpg' },
      { name: 'JPG to WebP', note: 'Once the files are JPGs, shrink them further for the web.', href: '/tools/jpg-to-webp' },
      { name: 'JPG to PDF', note: 'Put the renamed photos straight into a PDF.', href: '/tools/jpg-to-pdf' },
    ],
  },
  'png-to-jpg': {
    advanced: [
      {
        title: 'Transparency is flattened to white',
        body: 'JPG has no alpha channel. Transparent and semi-transparent pixels are filled with white before encoding, so logos on transparency change background. Use PNG to WebP if the alpha must stay.',
      },
      {
        title: 'Quality around 80–90% for photos',
        body: 'That range is a good balance of size and detail. Lower values shrink files more but show artifacts; text and line art often look better kept as PNG.',
      },
      {
        title: 'Compare before sharing',
        body: 'JPG compresses photographic detail far smaller than PNG, which is why photo-like images shrink dramatically. Check the output once before sending it on.',
      },
    ],
    alternatives: [
      { name: 'JPG to PNG', note: 'The reverse trip back to a lossless format.', href: '/tools/jpg-to-png' },
      { name: 'PNG to WebP', note: 'Smaller files than PNG while keeping transparency.', href: '/tools/png-to-webp' },
      { name: 'JPG to PDF', note: 'Combine JPGs into a PDF instead of converting formats.', href: '/tools/jpg-to-pdf' },
    ],
  },
  'jpg-to-png': {
    advanced: [
      {
        title: 'Nothing lost is restored',
        body: 'PNG preserves the pixels it is given, but detail already discarded when the source was saved as JPG cannot come back. This conversion stops further loss; it does not undo the original.',
      },
      {
        title: 'Expect larger files',
        body: 'Photographic content usually compresses far better as JPG. Choose PNG when lossless storage or later editing matters more than file size.',
      },
      {
        title: 'No quality slider for PNG',
        body: 'PNG is lossless, so the quality control does not apply to this output. The page starts with PNG selected and writes the decoded pixels exactly.',
      },
    ],
    alternatives: [
      { name: 'PNG to JPG', note: 'Back to a smaller, lossy JPG when size matters again.', href: '/tools/png-to-jpg' },
      { name: 'JPG to WebP', note: 'A smaller web-ready output from the same JPG source.', href: '/tools/jpg-to-webp' },
      { name: 'WebP to PNG', note: 'The same lossless endpoint from a WebP source.', href: '/tools/webp-to-png' },
    ],
  },
  'webp-to-jpg': {
    advanced: [
      {
        title: 'Transparency becomes white',
        body: 'JPG cannot store an alpha channel, so transparent WebP areas are filled white. If the transparency matters, convert to PNG instead.',
      },
      {
        title: 'A second lossy encode',
        body: 'WebP and JPG are both lossy, so re-encoding can soften fine detail slightly. Around 90% quality is a safe default for photos.',
      },
      {
        title: 'For apps that cannot read WebP',
        body: 'Some older apps and devices still reject WebP. JPG remains the most widely supported photo format, which is what this conversion is for.',
      },
    ],
    alternatives: [
      { name: 'WebP to PNG', note: 'Keep transparency and store the pixels losslessly.', href: '/tools/webp-to-png' },
      { name: 'JPG to WebP', note: 'The reverse trip when WebP support is not the problem.', href: '/tools/jpg-to-webp' },
      { name: 'JPG to PDF', note: 'Turn the JPGs into a PDF once they are converted.', href: '/tools/jpg-to-pdf' },
    ],
  },
  'jpg-to-webp': {
    advanced: [
      {
        title: 'Around 80% is a useful starting point',
        body: 'That setting often saves noticeable size over JPG. Raise it if artifacts appear around text or fine edges.',
      },
      {
        title: 'Keep the JPG original',
        body: 'The WebP settings here are lossy, and the conversion is another encode of already-compressed pixels. The JPG is the safer file to archive.',
      },
      {
        title: 'Keep a JPG copy for older software',
        body: 'All current major browsers display WebP, but some older apps and operating systems do not. Keep the originals for those cases.',
      },
    ],
    alternatives: [
      { name: 'WebP to JPG', note: 'Back to the most compatible format from a WebP source.', href: '/tools/webp-to-jpg' },
      { name: 'PNG to WebP', note: 'The same WebP output from a PNG source, transparency included.', href: '/tools/png-to-webp' },
      { name: 'JPG to PDF', note: 'A PDF instead of a lighter image format.', href: '/tools/jpg-to-pdf' },
    ],
  },
  'png-to-webp': {
    advanced: [
      {
        title: 'Transparency is kept',
        body: 'WebP supports an alpha channel, so transparent PNG backgrounds stay transparent. Unlike JPG output, no white fill is applied.',
      },
      {
        title: 'Lossy at these settings',
        body: 'Only colour detail is compressed and very fine lines may soften. For a truly lossless result, keep the PNG.',
      },
      {
        title: 'Modern browsers can write WebP',
        body: 'If a browser cannot encode WebP, the tool stops with a clear message and suggests JPG or PNG instead of producing a broken file.',
      },
    ],
    alternatives: [
      { name: 'WebP to PNG', note: 'Back to lossless PNG from a WebP source.', href: '/tools/webp-to-png' },
      { name: 'PNG to JPG', note: 'The smallest familiar format when transparency is not needed.', href: '/tools/png-to-jpg' },
      { name: 'JPG to WebP', note: 'The same WebP output from a JPG source.', href: '/tools/jpg-to-webp' },
    ],
  },
  'webp-to-png': {
    advanced: [
      {
        title: 'Transparency survives',
        body: 'PNG supports an alpha channel, so transparent WebP backgrounds remain transparent in the output.',
      },
      {
        title: 'Compression loss is not undone',
        body: 'PNG stores the decoded pixels exactly, but detail already discarded by the WebP encode cannot be recovered.',
      },
      {
        title: 'Animation keeps only one frame',
        body: 'The browser canvas captures the current frame of an animated WebP. Preserving every frame needs a dedicated animation tool.',
      },
    ],
    alternatives: [
      { name: 'WebP to JPG', note: 'A smaller, universally readable output when alpha is not needed.', href: '/tools/webp-to-jpg' },
      { name: 'PNG to WebP', note: 'Back to smaller WebP files from the PNG result.', href: '/tools/png-to-webp' },
      { name: 'JPG to PNG', note: 'The same lossless endpoint from a JPG source.', href: '/tools/jpg-to-png' },
    ],
  },
  'fill-pdf-forms': {
    advanced: [
      {
        title: 'Standard AcroForm fields only',
        body: 'Text boxes, checkboxes, dropdowns, and radio groups in ordinary AcroForm PDFs can be filled. Scanned forms and XFA forms expose no editable fields to browser libraries.',
      },
      {
        title: 'Flatten only when answers are final',
        body: 'Flattening draws the answers into the page so they cannot be edited again. Leave it off if the recipient still needs editable fields.',
      },
      {
        title: 'No fields listed? Edit instead',
        body: 'If no fields appear, the form is probably a scan or an XFA form. Use the Edit action on the file card to type onto the page instead of into fields.',
      },
    ],
    alternatives: [
      { name: 'Sign PDF', note: 'Add a signature after the form is filled.', href: '/tools/sign-pdf' },
      { name: 'Flatten PDF', note: 'Lock a filled form into the page when it must not change.', href: '/tools/flatten-pdf' },
      { name: 'Edit PDF', note: 'Type onto a form that has no fillable fields.', href: '/tools/edit-pdf' },
    ],
  },
  'add-page-labels': {
    advanced: [
      {
        title: 'Labels are not printed numbers',
        body: 'Page labels only change what a PDF viewer shows in its page navigator. Nothing is drawn on the pages — use Page Numbers when the numbers must be visible in print.',
      },
      {
        title: 'Front matter gets its own scheme',
        body: 'Set how many opening pages use roman numerals (i, ii, iii) and where main numbering restarts, so a thesis reads correctly in the navigator from page one.',
      },
      {
        title: 'A prefix can be added',
        body: 'Labels can carry a prefix such as “A-” or “Fig.” before each number. Page content itself is unchanged.',
      },
    ],
    alternatives: [
      { name: 'Page Numbers', note: 'Print visible numbers on the pages instead of viewer labels.', href: '/tools/add-page-numbers-to-pdf' },
      { name: 'Header & Footer', note: 'Add printed titles, dates, and numbering together.', href: '/tools/add-header-footer-to-pdf' },
      { name: 'Organize PDF', note: 'Reorder the pages before the label ranges are set.', href: '/tools/organize-pdf' },
    ],
  },
  'compare-pdfs': {
    advanced: [
      {
        title: 'Text diff, not a visual diff',
        body: 'The comparison works on the selectable text layer, line by line, with page markers. Changes to images, fonts, or layout are not detected.',
      },
      {
        title: 'Scans need OCR first',
        body: 'A scan has no text layer, so two scans show no differences. Make both copies searchable first, then compare the searchable files.',
      },
      {
        title: 'Keep the diff as a record',
        body: 'Additions are marked with + and removals with −. Download comparison.txt to keep a record of every changed line, or copy it from the result viewer.',
      },
    ],
    alternatives: [
      { name: 'PDF to Text', note: 'Extract one file’s text when you only need its words.', href: '/tools/pdf-to-text' },
      { name: 'Make PDF Searchable', note: 'Add the text layer a scanned pair needs before comparing.', href: '/tools/make-pdf-searchable' },
      { name: 'PDF to JPG', note: 'Inspect pages as images side by side when appearance is what changed.', href: '/tools/pdf-to-jpg' },
    ],
  },
  'add-image-to-pdf': {
    advanced: [
      {
        title: 'A visual stamp, not a signature',
        body: 'The image is drawn into a new copy of the PDF with no identity check, certificate, or audit trail. It does not prove who placed it.',
      },
      {
        title: 'PNG, JPG, and WebP are accepted',
        body: 'WebP is drawn to a canvas and embedded as high-quality JPEG because the PDF library does not support WebP. HEIC files need exporting as JPG first.',
      },
      {
        title: 'Coordinates are PDF points',
        body: 'Custom x and y are measured from the bottom-left corner of the page. Corner presets are usually easier; leave the page field blank to stamp every page.',
      },
    ],
    alternatives: [
      { name: 'Watermark', note: 'A diagonal text mark instead of a placed image.', href: '/tools/watermark-pdf' },
      { name: 'Sign PDF', note: 'A drawn signature when approval is the real goal.', href: '/tools/sign-pdf' },
      { name: 'Extract Images', note: 'Pull an embedded logo or photo out of a PDF first.', href: '/tools/extract-images-from-pdf' },
    ],
  },
  'grayscale-pdf': {
    advanced: [
      {
        title: 'Text stops being selectable',
        body: 'Each page is rebuilt as a grayscale JPEG image. Searchable and copyable words become pixels, so keep the original when the text layer matters.',
      },
      {
        title: 'Smaller is common, not guaranteed',
        body: 'Removing colour often shrinks a scan, but very detailed pages can stay large after JPEG encoding. Check the download size before relying on the saving.',
      },
      {
        title: 'Made for print and archives',
        body: 'Grayscale suits black-and-white printing and documents where colour adds noise. The original file is never changed.',
      },
    ],
    alternatives: [
      { name: 'Compress PDF', note: 'Shrink the file while keeping colour pages selectable where possible.', href: '/tools/compress-pdf' },
      { name: 'Flatten PDF', note: 'Rasterize pages for a fixed, uneditable copy.', href: '/tools/flatten-pdf' },
      { name: 'PDF to JPG', note: 'Export pages as colour images instead of a grayscale PDF.', href: '/tools/pdf-to-jpg' },
    ],
  },
  'reverse-pdf-pages': {
    advanced: [
      {
        title: 'The whole document flips',
        body: 'This reverses every page. For a partial flip, extract the range, reverse that file, then merge it back in the right place.',
      },
      {
        title: 'Pages are copied, not re-rendered',
        body: 'Vectors, images, and selectable text keep their original quality. Only the page order changes.',
      },
      {
        title: 'Interactive extras may not carry over',
        body: 'Page content survives the rebuild, but forms, outlines, and signatures can be dropped when the order is rewritten.',
      },
    ],
    alternatives: [
      { name: 'Organize PDF', note: 'Set an arbitrary order visually instead of a full reversal.', href: '/tools/organize-pdf' },
      { name: 'Extract Pages', note: 'Pull out a range to reverse on its own.', href: '/tools/extract-pdf-pages' },
      { name: 'Interleave PDF Pages', note: 'Alternate pages from two files when order comes from a second document.', href: '/tools/interleave-pdf-pages' },
    ],
  },
  'remove-blank-pages': {
    advanced: [
      {
        title: 'Detection renders each page',
        body: 'Pages are rasterised at a small scale and checked for non-white pixels. That catches blank scans with no text layer, which a text-only check would miss.',
      },
      {
        title: 'Review the list before removing',
        body: 'Faint watermarks and off-white backgrounds count as content, and a nearly blank page can be flagged either way. Nothing is removed until you confirm the detected pages.',
      },
      {
        title: 'Kept pages are copied through',
        body: 'Remaining pages retain their original content and quality. Only the pages you approve are dropped.',
      },
    ],
    alternatives: [
      { name: 'Delete Pages', note: 'Name exact page ranges to remove yourself.', href: '/tools/delete-pdf-pages' },
      { name: 'Clean PDF', note: 'Strip hidden extras once the blank pages are gone.', href: '/tools/clean-pdf' },
      { name: 'Organize PDF', note: 'Remove and reorder pages visually with previews.', href: '/tools/organize-pdf' },
    ],
  },
  'interleave-pdf-pages': {
    advanced: [
      {
        title: 'Two files, alternating pages',
        body: 'Pages alternate from the first and second PDFs. The longer file simply runs out last, and its remaining pages are appended in their original order.',
      },
      {
        title: 'More than two? Merge in groups',
        body: 'This tool handles two files. Merge extra documents first, then interleave the two results if you need a larger rotation.',
      },
      {
        title: 'Pages are copied, not re-encoded',
        body: 'Text and images keep their quality because pages are moved rather than rendered. Forms, outlines, and signatures may not carry over.',
      },
    ],
    alternatives: [
      { name: 'Merge PDF', note: 'All of one file, then all of the next, instead of alternating.', href: '/tools/merge-pdf' },
      { name: 'Organize PDF', note: 'Build any order manually with page previews.', href: '/tools/organize-pdf' },
      { name: 'Reverse PDF Pages', note: 'Flip one document when the second file is not the problem.', href: '/tools/reverse-pdf-pages' },
    ],
  },
  'pdf-attachments': {
    advanced: [
      {
        title: 'Document-level attachments only',
        body: 'Files embedded at the document level — the kind Adobe, Word, and pdf-lib write — are listed, extracted, and removable. Files attached to individual pages are not covered.',
      },
      {
        title: 'Removal deletes the bytes',
        body: 'Removing an attachment unlinks its name-tree entry and prunes unreachable objects from the output, saved without object streams, so the removed bytes are not hiding elsewhere in the file.',
      },
      {
        title: 'Limits keep batches manageable',
        body: 'Embed up to 25 MB per file and 50 files at a time. Duplicate names are renamed automatically, such as invoice-2.txt, so nothing is silently overwritten.',
      },
      {
        title: 'Extraction keeps original bytes',
        body: 'Attached files download byte-for-byte, including Flate-compressed streams, which are decoded locally. Several files arrive together in a ZIP.',
      },
    ],
    alternatives: [
      { name: 'Clean PDF', note: 'Strip attachments together with metadata, scripts, and annotations.', href: '/tools/clean-pdf' },
      { name: 'PDF to PDF/A', note: 'Check whether your archive accepts embedded files before converting.', href: '/tools/pdf-to-pdfa' },
      { name: 'Desktop reader', note: 'Use a desktop app that supports page-level attachments when those are what you need.' },
    ],
  },
  'flip-pdf': {
    advanced: [
      { title: 'Mirror, do not rotate', body: 'Flipping swaps left with right (or top with bottom) like a mirror image. Text reads backwards after a flip — that is expected. Use Rotate PDF when you only want to turn the page.' },
      { title: 'Vector content preserved', body: 'Pages are re-laid out as embedded vector content on same-size pages, not screenshots, so text and images stay sharp. Editing tools that fix text line by line may treat mirrored text specially.' },
      { title: 'Cropped pages', body: 'Because each page is re-laid out in full, a flip applies to the whole page area the producer exported, which can differ from a cropped view. Check the preview before sharing.' },
    ],
    alternatives: [
      { name: 'Rotate PDF', note: 'Turn pages 90°, 180°, or 270° without mirroring.', href: '/tools/rotate-pdf' },
      { name: 'Crop PDF', note: 'Trim margins instead of mirroring.', href: '/tools/crop-pdf' },
    ],
  },
  'pdf-to-markdown': {
    advanced: [
      { title: 'Heuristic structure detection', body: 'Headings come from font-size ratios, lists from line prefixes, and tables from aligned columns. Unusual layouts can misclassify — proofread the .md before publishing it.' },
      { title: 'Scans need OCR first', body: 'Pages without a text layer produce no Markdown. Run Make PDF searchable (OCR) first, then convert the searchable copy.' },
      { title: 'Page separators are optional', body: 'Turn on page markers to insert an HTML comment between pages — handy when you need to map rewritten text back to source pages.' },
    ],
    alternatives: [
      { name: 'PDF to Text', note: 'Plain text with no Markdown structure applied.', href: '/tools/pdf-to-text' },
      { name: 'Markdown to PDF', note: 'The reverse trip: turn Markdown back into a clean PDF.', href: '/tools/markdown-to-pdf' },
      { name: 'PDF to Word', note: 'Editable DOCX when you need Word styling instead.', href: '/tools/pdf-to-word' },
    ],
  },
  'invert-pdf': {
    advanced: [
      { title: 'Rasterized output', body: 'Like grayscale and compress, inversion re-renders each page as an image, so text is no longer selectable. Keep the original for editing or copying text.' },
      { title: 'Print warning', body: 'White backgrounds become black, which uses a lot of ink or toner. Print the original; use inverted copies for screen reading.' },
      { title: 'Photos invert too', body: 'Images are inverted along with the page — expect negative-photo looks on pictures, by design.' },
    ],
    alternatives: [
      { name: 'Grayscale PDF', note: 'Remove colour while keeping light backgrounds.', href: '/tools/grayscale-pdf' },
      { name: 'Compress PDF', note: 'Shrink the file without changing its colours.', href: '/tools/compress-pdf' },
    ],
  },
  'booklet-pdf': {
    advanced: [
      { title: 'Saddle-stitch order', body: 'Pages are imposed so each double-sided sheet carries the last and first pages on its front. Fold, stack in order, and staple through the fold at the spine.' },
      { title: 'Padding to fours', body: 'Booklets need a multiple of four pages. Short documents are padded with blanks that land inside the back cover and centre spread.' },
      { title: 'Print settings matter', body: 'Use actual size (100%) and flip on the short edge for these landscape sheets. “Fit to page” will shrink pages and break the fold alignment.' },
    ],
    alternatives: [
      { name: 'N-up PDF', note: 'Several pages per sheet without booklet ordering.', href: '/tools/n-up-pdf' },
      { name: 'Merge PDF', note: 'Combine chapters before imposing the booklet.', href: '/tools/merge-pdf' },
    ],
  },
  'pdf-info': {
    advanced: [
      { title: 'Encrypted files still report', body: 'Version, page count, sizes, and metadata outside the encryption are readable without a password. Fonts and attachments need Unlock PDF first.' },
      { title: 'Fonts are by BaseFont name', body: 'Subset fonts appear under their producer names (often with a +ABCDEF prefix). That identifies the font family, not whether every glyph is embedded.' },
      { title: 'Copy as JSON', body: 'The copy button emits the full report as JSON — handy for support tickets, archival records, and preflight notes.' },
    ],
    alternatives: [
      { name: 'Edit PDF metadata', note: 'Change the title, author, and other Info fields.', href: '/tools/edit-pdf-metadata' },
      { name: 'Clean PDF', note: 'Strip metadata entirely instead of just reading it.', href: '/tools/clean-pdf' },
      { name: 'PDF Attachments', note: 'Extract the embedded files this report lists.', href: '/tools/pdf-attachments' },
    ],
  },
  'split-by-bookmarks': {
    advanced: [
      { title: 'Parts run to the next bookmark', body: 'Each part starts at its bookmark page and ends the page before the next bookmark. Pages before the first bookmark are not included in any part.' },
      { title: 'Names come from your outline', body: 'Part files are named after bookmark titles with unsafe characters replaced. Keep the original PDF if you need the pre-bookmark pages.' },
      { title: 'Nested bookmarks flatten', body: 'Sub-bookmarks become their own parts in reading order, so a chapter/book structure splits into every section file.' },
    ],
    alternatives: [
      { name: 'Split PDF', note: 'Manual ranges when a PDF has no outline or you want custom cut points.', href: '/tools/split-pdf' },
      { name: 'Extract Pages', note: 'Pull a few exact pages without splitting the whole document.', href: '/tools/extract-pdf-pages' },
    ],
  },
  'create-fillable-form': {
    advanced: [
      { title: 'Coordinates are points from bottom-left', body: '72 pt = 1 inch. On A4 (595 × 842 pt) a field at y=700 sits near the top. Measure from a printed proof if placement is critical.' },
      { title: 'Reader compatibility', body: 'Standard AcroForm fields open in Acrobat, Preview, and browser viewers. Some minimal viewers show fields read-only — test before distributing.' },
      { title: 'Then fill it here', body: 'Use Fill PDF Forms to complete the form you just created, keeping everything in one tab.' },
    ],
    alternatives: [
      { name: 'Fill PDF Forms', note: 'Complete fields that already exist in a PDF.', href: '/tools/fill-pdf-forms' },
      { name: 'Annotate PDF', note: 'Visual marks where editable fields are not needed.', href: '/tools/annotate-pdf' },
    ],
  },
  'bates-numbering': {
    advanced: [
      { title: 'Continue across files', body: 'Number each file with the start value where the previous file ended. The preview shows each file’s first and last label before you run.' },
      { title: 'Digit width widens', body: 'If the counter outgrows the padded width it grows (999999 → 1000000) rather than truncating, so labels never collide.' },
      { title: 'A text layer, not paint', body: 'Stamps are real text drawn on top — selectable and removable with the editor, unlike rasterized productions.' },
    ],
    alternatives: [
      { name: 'Page Numbers', note: 'Simple 1..N page numbering without prefixes.', href: '/tools/add-page-numbers-to-pdf' },
      { name: 'Header & Footer', note: 'Free-text stamps with page tokens.', href: '/tools/add-header-footer-to-pdf' },
    ],
  },
  'pdf-to-html': {
    advanced: [
      { title: 'Positioned, not semantic', body: 'Lines keep PDF coordinates on page-sized sections. Headings and paragraphs are not inferred — expect to tidy structure in your editor.' },
      { title: 'Scans need OCR first', body: 'Image-only PDFs have no text layer and fail with a clear message. Run Make PDF Searchable, then convert the searchable copy.' },
      { title: 'Fonts are generic', body: 'The HTML uses a standard font stack. Embed your own webfonts afterwards if brand fidelity matters.' },
    ],
    alternatives: [
      { name: 'PDF to Word', note: 'Editable paragraphs when layout fidelity matters less.', href: '/tools/pdf-to-word' },
      { name: 'PDF to Markdown', note: 'Clean reading text for docs and notes.', href: '/tools/pdf-to-markdown' },
    ],
  },
  'pdf-to-epub': {
    advanced: [
      { title: 'Reflow beats layout', body: 'EPUB text resizes to the e-reader. Paragraph breaks are inferred from line spacing, so poetry and dense tables may reflow oddly.' },
      { title: 'Chapter grouping', body: 'One chapter per page is predictable for citing pages. Group 5–10 pages for novel-like chapters.' },
      { title: 'Metadata carried over', body: 'Title and author come from the PDF document info when present, falling back to the file name.' },
    ],
    alternatives: [
      { name: 'PDF to Markdown', note: 'Plain reading text for notes apps.', href: '/tools/pdf-to-markdown' },
      { name: 'PDF to HTML', note: 'Positioned web page instead of an e-book package.', href: '/tools/pdf-to-html' },
    ],
  },
  'resize-image': {
    advanced: [
      { title: 'Aspect ratio is locked', body: 'All modes preserve proportions — you choose which dimension drives the scale, never distortion.' },
      { title: 'JPG vs PNG', body: 'JPG is smaller but flattens transparency onto white. PNG keeps transparency and is lossless — better for logos and screenshots.' },
      { title: 'Upscaling adds no detail', body: 'Enlarging spreads existing pixels. For print, start from the largest original you have.' },
    ],
    alternatives: [
      { name: 'JPG to PNG', note: 'Format conversion without resizing.', href: '/tools/jpg-to-png' },
      { name: 'Compress PDF', note: 'Shrink whole documents when the image lives inside a PDF.', href: '/tools/compress-pdf' },
    ],
  },
  'deskew-pdf': {
    advanced: [
      { title: 'Measured per page', body: 'Each page’s skew is detected independently by projection profile, so mixed scans straighten correctly.' },
      { title: 'White margin, no cropping', body: 'The page grows to fit the rotated content — nothing at the corners is cut off.' },
      { title: 'Rebuilt as images', body: 'Output pages are pictures. Run Make PDF Searchable (OCR) afterwards for selectable text.' },
    ],
    alternatives: [
      { name: 'Rotate PDF', note: 'Exact 90° steps when pages are sideways rather than skewed.', href: '/tools/rotate-pdf' },
      { name: 'Make PDF Searchable', note: 'OCR the straightened copy for selectable text.', href: '/tools/make-pdf-searchable' },
    ],
  },
  'split-by-text': {
    advanced: [
      { title: 'Pick distinctive page-top text', body: 'Headings repeat verbatim on every part start. Short common words match too often — include the chapter heading exactly as printed.' },
      { title: 'Exact line vs anywhere', body: 'Exact-line mode requires the marker to be a whole line by itself. Anywhere mode matches inside sentences — useful for stamps like “PAID” anywhere on an invoice page.' },
      { title: 'Part 1 keeps the front matter', body: 'By default pages before the first match stay together as part 1. Start-at-first-match drops them when you only want the matched sections.' },
    ],
    alternatives: [
      { name: 'Split PDF', note: 'Manual page ranges when text search is not needed.', href: '/tools/split-pdf' },
      { name: 'Split by Bookmarks', note: 'Use the document outline instead of text when bookmarks exist.', href: '/tools/split-by-bookmarks' },
    ],
  },
  'verify-signatures': {
    advanced: [
      { title: 'Structure, not trust', body: 'This inspector never validates cryptography. A listed signature with a signer name is whatever the file producer wrote — verify trust in Acrobat or DSS for legal reliance.' },
      { title: 'Partial coverage is common', body: 'Incrementally updated or multiply-signed files legitimately leave bytes outside the signed ranges. Whole-file coverage is the strongest simple signal.' },
      { title: 'Unsigned fields are placeholders', body: 'An empty signature field means someone prepared the file for signing. Nothing has been signed in it yet.' },
    ],
    alternatives: [
      { name: 'Protect PDF', note: 'Password-encrypt a file after checking its signatures.', href: '/tools/protect-pdf' },
      { name: 'Sign PDF', note: 'Add a visible signature image (not a digital signature).', href: '/tools/sign-pdf' },
    ],
  },
  'pdf-to-svg': {
    advanced: [
      { title: 'Raster inside SVG', body: 'Pages are PNGs embedded in SVG wrappers. Files open anywhere SVG works, but text is not selectable and shapes are not vectors.' },
      { title: 'Pick DPI for the destination', body: '150 DPI suits screens; 300 DPI suits print but makes much larger SVGs since the PNG is embedded whole.' },
      { title: 'Want real text?', body: 'Use PDF to HTML for positioned selectable text, or PDF to JPG for plain pictures without the SVG wrapper.' },
    ],
    alternatives: [
      { name: 'PDF to JPG', note: 'Page pictures without the SVG wrapper.', href: '/tools/pdf-to-jpg' },
      { name: 'Extract Images', note: 'Pull the embedded images instead of rendering pages.', href: '/tools/extract-images-from-pdf' },
    ],
  },
};

export function getToolExtra(slug: string): ToolExtra | null {
  return TOOL_EXTRAS[slug] ?? null;
}
