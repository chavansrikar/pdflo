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
};

export function getToolExtra(slug: string): ToolExtra | null {
  return TOOL_EXTRAS[slug] ?? null;
}
