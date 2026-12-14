import type { Tool } from '../types';

/**
 * Organize tools. Edit names, SEO copy, steps, FAQs, and related
 * links here. Every slug must also exist in the component map in
 * `src/components/tools/registry.tsx`; typecheck enforces the pairing.
 */
export const ORGANIZE_TOOLS = [
  {
    slug: 'merge-pdf',
    amount: 0,
    name: 'Merge PDF',
    h1: 'Merge PDF files',
    metaTitle: 'Merge PDF Files Online — Free & Private',
    metaDescription:
      'Combine PDF files in your browser. Drag to reorder, merge in seconds, and download — your files are never uploaded. Free, private, and no sign-up.',
    blurb: 'Combine contracts, scans, and attachments into one clean file — in the order you choose.',
    intro:
      'Drop in two or more PDFs, put them in the right order, and download one combined document. Everything happens locally in this tab.',
    category: 'organize',
    icon: 'merge',
    keywords: ['merge pdf', 'combine pdf', 'merge pdf without uploading', 'private pdf merger'],
    steps: [
      {
        title: 'Add your files',
        body: 'Drop two or more PDFs into the tool, or browse for them. Use the arrows to arrange the final order.',
      },
      {
        title: 'Merge them',
        body: 'PDFNest copies every page, in order, into a single new PDF. Nothing is re-rendered, so page quality stays intact.',
      },
      {
        title: 'Download and go',
        body: 'The combined file is saved straight to your device. No email, no account, no queue.',
      },
    ],
    faqs: [
      {
        q: 'Are my PDFs uploaded when I merge them?',
        a: 'No. The merge runs with pdf-lib inside your browser tab. There is no file-upload endpoint in the product, and we cannot see your documents.',
      },
      {
        q: 'How many files can I merge at once?',
        a: 'Up to 30 PDFs, 200 MB per file. Your device memory is the real limit — merging a few hundred megabytes at once works best on desktop browsers.',
      },
      {
        q: 'Will bookmarks, forms, and signatures survive the merge?',
        a: 'Pages and their visible content are preserved. Interactive forms, bookmarks, attachments, and digital signatures from the source files may not carry over. Always keep the originals.',
      },
    ],
    related: ['split-pdf', 'organize-pdf', 'interleave-pdf-pages'],
  },

  {
    slug: 'split-pdf',
    amount: 0,
    name: 'Split PDF',
    h1: 'Split a PDF into separate files',
    metaTitle: 'Split PDF Online — Free, Private, No Upload',
    metaDescription:
      'Extract pages or split a PDF into separate files without uploading it. Choose every page, fixed chunks, or custom ranges. Free and private.',
    blurb: 'Pull out the pages you need, or break a long document into tidy, separate files.',
    intro:
      'Extract a page, a section, or every page as its own PDF. Choose a splitting rule and download everything as one clean ZIP.',
    category: 'organize',
    icon: 'split',
    keywords: ['split pdf', 'extract pdf pages', 'separate pdf pages', 'split pdf without upload'],
    steps: [
      {
        title: 'Choose your split',
        body: 'Split every page into its own file, cut the document into fixed chunks, or type ranges like 1-3, 7, 10-12.',
      },
      {
        title: 'Split locally',
        body: 'PDFNest copies the selected pages into new PDFs. Original page quality and page size are preserved.',
      },
      {
        title: 'Download the ZIP',
        body: 'All resulting PDFs arrive in a single ZIP. Unzip and use them wherever you need.',
      },
    ],
    faqs: [
      {
        q: 'How do custom page ranges work?',
        a: 'Separate each output file with a comma: 1-3, 5, 8-10 creates three PDFs. Leave either side of a dash blank to use the start or end of the document, for example 12- or -5.',
      },
      {
        q: 'Does splitting reduce quality?',
        a: 'No. Pages are copied as-is, not re-rendered or re-compressed. The only change is which pages end up in each new file.',
      },
      {
        q: 'Can I split a password-protected PDF?',
        a: 'Not yet. Remove the password with the software that created it, then run the unlocked file through PDFNest.',
      },
    ],
    related: ['merge-pdf', 'extract-pdf-pages', 'organize-pdf', 'split-by-bookmarks', 'split-by-text'],
  },

  {
    slug: 'organize-pdf',
    amount: 0,
    name: 'Organize PDF',
    h1: 'Reorder, rotate, and delete pages',
    metaTitle: 'Organize PDF Pages Online — Reorder, Rotate, Delete',
    metaDescription:
      'Fix a sideways scan and remove blank pages without uploading your PDF. Reorder, rotate, and delete pages in your browser. Free and private.',
    blurb: 'Fix a sideways scan, ditch blank pages, and put every page in the right order.',
    intro:
      'Nudge pages into place, rotate the ones that scanned sideways, and remove what you do not need. Your PDF is rebuilt locally when you save.',
    category: 'organize',
    icon: 'organize',
    keywords: ['reorder pdf pages', 'rotate pdf', 'delete pdf pages', 'organize pdf without upload'],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in one document. Every page becomes a numbered tile, in its current order.',
      },
      {
        title: 'Make your changes',
        body: 'Move pages up or down, rotate them in 90° steps, or mark the ones you want to remove. Deleted pages can be restored before you save.',
      },
      {
        title: 'Save a fresh copy',
        body: 'PDFNest writes the new page order and rotation into a new PDF. Your original file is untouched.',
      },
    ],
    faqs: [
      {
        q: 'Does organizing a PDF reduce its quality?',
        a: 'No. This tool only changes page order, page rotation, and which pages are included. Page content is copied without re-rendering.',
      },
      {
        q: 'Can I undo a deletion?',
        a: 'Yes. Tiles marked for removal stay visible and can be restored until you click Save. Nothing is written to disk before then.',
      },
      {
        q: 'Why do previews take a moment to appear?',
        a: 'Every visible thumbnail is rendered on your device with pdf.js, not downloaded from a server. Large documents are capped at 150 previews so the tab stays responsive; page order and saving still cover every page.',
      },
    ],
    related: ['merge-pdf', 'split-pdf', 'rotate-pdf'],
  },

  {
    slug: 'rotate-pdf',
    amount: 0,
    name: 'Rotate PDF',
    h1: 'Rotate PDF pages',
    metaTitle: 'Rotate PDF Online — Free & Private',
    metaDescription:
      'Turn sideways scans and upside-down pages the right way up in your browser. Rotate every page or just a few, then download. No uploads, no account.',
    blurb: 'Turn a sideways scan or an upside-down page the right way up, in one pass.',
    intro:
      'Choose 90° right, 180°, or 90° left. Rotate the whole document or only the pages that saved the wrong way. The PDF is rebuilt locally.',
    category: 'organize',
    icon: 'rotate',
    keywords: ['rotate pdf', 'turn pdf page', 'fix sideways pdf', 'rotate pdf without upload'],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in the document that needs rotating. Page count loads locally.',
      },
      {
        title: 'Pick a rotation',
        body: 'Rotate every page or enter specific page numbers. Rotation is added to each page’s existing angle.',
      },
      {
        title: 'Download the fixed copy',
        body: 'A new PDF is saved to your device. Your original file is never changed.',
      },
    ],
    faqs: [
      {
        q: 'Does rotating reduce PDF quality?',
        a: 'No. Only the page rotation flag is changed. Text and images are not re-encoded.',
      },
      {
        q: 'Can I rotate only one page?',
        a: 'Yes. Choose “Choose pages” and enter page numbers or ranges such as 2, 5-7. Everything else is left alone.',
      },
      {
        q: 'Will this work on a password-protected PDF?',
        a: 'Not yet. Remove the password with the app that created it, then rotate the unlocked file.',
      },
    ],
    related: ['organize-pdf', 'crop-pdf', 'merge-pdf', 'flip-pdf', 'deskew-pdf'],
  },

  {
    slug: 'extract-pdf-pages',
    amount: 0,
    name: 'Extract pages',
    h1: 'Extract pages from a PDF',
    metaTitle: 'Extract Pages from PDF Online — Free',
    metaDescription:
      'Keep only the pages you need from a PDF. Enter page ranges, reorder them, and download a clean new file — all in your browser without uploads.',
    blurb: 'Keep only the pages that matter and build a clean new PDF, in your chosen order.',
    intro:
      'Enter pages or ranges and PDFNest copies them into a new PDF. Useful for pulling a chapter, an invoice, or a signed page out of a larger file.',
    category: 'organize',
    icon: 'extract-pages',
    keywords: ['extract pdf pages', 'save pdf pages', 'pull pages from pdf', 'extract pages without upload'],
    steps: [
      {
        title: 'Add the source PDF',
        body: 'Drop in the document you want to take pages from.',
      },
      {
        title: 'List the pages to keep',
        body: 'Use ranges like 1-3, 7, 10-. The output follows the order you type.',
      },
      {
        title: 'Download the extract',
        body: 'You get one new PDF with only those pages. Nothing is uploaded or queued.',
      },
    ],
    faqs: [
      {
        q: 'Is extracting the same as splitting?',
        a: 'Extracting makes one new PDF containing selected pages. Split PDF creates several separate files or a ZIP. Extract is faster when you only need one output.',
      },
      {
        q: 'Can I put the pages in a different order?',
        a: 'Yes. Write the ranges in the order you want, for example 5-7, 1-2. Duplicate pages are removed automatically.',
      },
      {
        q: 'Does it change page quality?',
        a: 'No. Pages are copied as-is, including page size and rotation. There is no re-rendering.',
      },
    ],
    related: ['split-pdf', 'delete-pdf-pages', 'organize-pdf'],
  },

  {
    slug: 'delete-pdf-pages',
    amount: 0,
    name: 'Delete pages',
    h1: 'Delete pages from a PDF',
    metaTitle: 'Delete Pages from PDF Online — Free',
    metaDescription:
      'Remove blank, duplicate, or unwanted pages from a PDF. Enter page ranges and download a clean copy. Processed entirely in your browser.',
    blurb: 'Drop blank scans and unwanted pages from a PDF without touching the rest.',
    intro:
      'Name the pages to remove and PDFNest keeps everything else in the original order. A new copy is saved to your device.',
    category: 'organize',
    icon: 'delete-pages',
    keywords: ['delete pdf pages', 'remove pages from pdf', 'delete blank page pdf', 'remove pdf pages without upload'],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in the document. PDFNest shows its page count right away.',
      },
      {
        title: 'Enter pages to remove',
        body: 'Use ranges like 2, 5-7. Everything else is preserved in order.',
      },
      {
        title: 'Download the clean copy',
        body: 'The new PDF excludes those pages. The original stays untouched.',
      },
    ],
    faqs: [
      {
        q: 'Can I undo a deletion?',
        a: 'The original file on your disk is never modified, so keep it until you are happy with the new copy. Inside PDFNest, simply adjust the page ranges and run it again.',
      },
      {
        q: 'Can I remove every page?',
        a: 'A PDF needs at least one page. PDFNest refuses to create an empty document and tells you before processing.',
      },
      {
        q: 'Are bookmarks updated?',
        a: 'Pages are copied without re-rendering, but bookmarks pointing to removed pages may be dropped. Check the result if navigation matters.',
      },
    ],
    related: ['extract-pdf-pages', 'organize-pdf', 'remove-blank-pages'],
  },

  {
    slug: 'n-up-pdf',
    amount: 0,
    name: 'N-up PDF',
    h1: 'Print multiple PDF pages per sheet',
    metaTitle: 'N-up PDF — Print 2, 4, 6, or 9 Pages per Sheet',
    metaDescription:
      'Combine multiple PDF pages onto one sheet for handouts and printing. Choose 2, 4, 6, or 9-up, A4 or Letter, orientation, margins, and borders. Runs locally in your browser.',
    blurb: 'Turn a long PDF into compact handouts with 2, 4, 6, or 9 pages per sheet.',
    intro:
      'Choose a grid, paper size, and margin. PDFNest builds a new print-ready PDF on your device — the original file is untouched.',
    category: 'organize',
    icon: 'n-up',
    keywords: [
      'n-up pdf',
      'multiple pages per sheet',
      'pdf handout',
      'print 2 pages per sheet',
      'pdf 4 up',
      'pdf n-up without upload',
    ],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in the document you want to print more compactly.',
      },
      {
        title: 'Pick the layout',
        body: 'Choose pages per sheet, paper size, orientation, margin, and whether to draw borders.',
      },
      {
        title: 'Download the sheets',
        body: 'Inspect the result, then print it or save it for later.',
      },
    ],
    faqs: [
      {
        q: 'Does N-up change the page order?',
        a: 'No. Pages are placed left to right, top to bottom in their original order. Use Organize first if you need to reorder or rotate pages.',
      },
      {
        q: 'Will links, forms, or comments survive?',
        a: 'Pages are embedded as visual content. Links, form fields, comments, and digital signatures may not carry over. The visible page content is preserved.',
      },
      {
        q: 'What paper sizes are supported?',
        a: 'A4, US Letter, or the first page’s dimensions. Portrait and landscape orientations are available for each.',
      },
      {
        q: 'Is the file uploaded?',
        a: 'No. The new PDF is built with pdf-lib inside your browser tab. There is no upload endpoint.',
      },
    ],
    related: ['organize-pdf', 'rotate-pdf', 'crop-pdf', 'booklet-pdf'],
  },

  {
    slug: 'resize-pdf',
    amount: 0,
    name: 'Resize PDF',
    h1: 'Change PDF page size to A4, Letter, or Legal',
    metaTitle: 'Resize PDF Pages to A4, Letter, or Legal — Free',
    metaDescription:
      'Give every PDF page the same size for printing or submission. Choose A4, Letter, Legal, A3, A5, or match the first page, with fit or stretch scaling. Runs in your browser.',
    blurb: 'Give every page the same size for printing, forms, or a document portal.',
    intro:
      'Pick a target paper size and scale the content to fit. PDFNest rebuilds the PDF on your device and keeps text selectable.',
    category: 'organize',
    icon: 'page-size',
    keywords: [
      'change pdf page size',
      'resize pdf',
      'pdf to a4',
      'pdf to letter',
      'scale pdf pages',
      'fit pdf to page',
    ],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in a file with mixed page sizes or a size that does not match your printer.',
      },
      {
        title: 'Choose the target',
        body: 'Pick A4, Letter, Legal, A3, A5, or match the first page. Choose orientation, scaling, and margin.',
      },
      {
        title: 'Save the resized PDF',
        body: 'Inspect the result, then download a copy. The original file is unchanged.',
      },
    ],
    faqs: [
      {
        q: 'Does resizing change the text?',
        a: 'No. Pages are embedded as vector content and scaled, so text stays selectable and searchable. Stretch mode can distort the proportions of images and text.',
      },
      {
        q: 'What is the difference between Fit and Stretch?',
        a: 'Fit keeps the source proportions and centers the page inside the margins. Stretch fills the target page exactly, which can make a portrait page look wide or a landscape page look tall.',
      },
      {
        q: 'Can I resize only some pages?',
        a: 'Not in one run. Extract the pages you want to resize, process them, then merge them back with the untouched pages.',
      },
      {
        q: 'Is the file uploaded?',
        a: 'No. The PDF is rebuilt with pdf-lib inside your browser tab. There is no upload endpoint.',
      },
    ],
    related: ['crop-pdf', 'n-up-pdf', 'rotate-pdf'],
  },

  {
    slug: 'reverse-pdf-pages',
    amount: 0,
    name: 'Reverse PDF pages',
    h1: 'Reverse the pages in a PDF',
    metaTitle: 'Reverse PDF Pages Online — Free & Private',
    metaDescription:
      'Flip a PDF so the last page comes first. Pages are copied in reverse order in your browser, with no upload and no quality loss.',
    blurb: 'Flip the whole document — the last page becomes the first.',
    intro:
      'Useful for scanned documents saved back-to-front, booklets, or any export that came out in the wrong order. The pages are copied, never re-rendered.',
    category: 'organize',
    icon: 'organize',
    keywords: ['reverse pdf pages', 'flip pdf order', 'reverse pdf online', 'private pdf tool'],
    steps: [
      { title: 'Add one PDF', body: 'Drop the document you want to flip. Nothing is uploaded.' },
      { title: 'Reverse it', body: 'PDFNest copies the pages from last to first into a new file.' },
      { title: 'Download', body: 'Your reversed PDF is saved straight to your device.' },
    ],
    faqs: [
      {
        q: 'Does reversing re-render the pages?',
        a: 'No. Pages are copied with their original vectors and images, so quality and selectable text are preserved.',
      },
      {
        q: 'Will bookmarks or form fields survive?',
        a: 'Page content does. Interactive forms, outlines, and signatures may not carry over after a page-order rebuild.',
      },
      {
        q: 'Can I reverse only some pages?',
        a: 'This tool flips the whole document. Extract a range first, reverse it, then merge it back if you need a partial flip.',
      },
      {
        q: 'Is my PDF uploaded?',
        a: 'No. Everything happens in this browser tab with pdf-lib.',
      },
    ],
    related: ['organize-pdf', 'interleave-pdf-pages', 'merge-pdf'],
  },

  {
    slug: 'remove-blank-pages',
    amount: 0,
    name: 'Remove blank pages',
    h1: 'Remove blank pages from a PDF',
    metaTitle: 'Remove Blank PDF Pages Online — Free & Private',
    metaDescription:
      'Find and delete empty pages from a PDF locally. Blank scans and empty exports are detected in your browser with no upload.',
    blurb: 'Find empty scans and blank exports, then delete only the pages you choose.',
    intro:
      'Every page is rendered at low resolution in this tab and checked for visible ink. You review the detected pages before anything is removed.',
    category: 'organize',
    icon: 'delete-pages',
    keywords: ['remove blank pdf pages', 'delete empty pdf pages', 'clean pdf scans', 'private pdf tool'],
    steps: [
      { title: 'Add a PDF', body: 'Drop a scan or export that has empty pages. The scan stays on your device.' },
      { title: 'Review detected pages', body: 'Blank pages are listed with checkboxes. Uncheck any page you want to keep.' },
      { title: 'Remove and download', body: 'Only the selected pages are dropped from a rebuilt copy.' },
    ],
    faqs: [
      {
        q: 'How does it detect a blank page?',
        a: 'Each page is rasterised at a small scale and checked for non-white pixels. That catches blank scans with no text layer too.',
      },
      {
        q: 'Could a nearly blank page be removed?',
        a: 'Faint watermarks or off-white backgrounds count as content. Always review the checkbox list before removing.',
      },
      {
        q: 'Does it change the other pages?',
        a: 'No. Remaining pages are copied through with their original content and quality.',
      },
      {
        q: 'Is the file uploaded?',
        a: 'No. Detection and removal both run inside your browser.',
      },
    ],
    related: ['clean-pdf', 'delete-pdf-pages', 'compress-pdf'],
  },

  {
    slug: 'interleave-pdf-pages',
    amount: 0,
    name: 'Interleave PDF pages',
    h1: 'Interleave pages from two PDFs',
    metaTitle: 'Interleave PDF Pages Online — Free & Private',
    metaDescription:
      'Alternate pages from two PDFs — A1, B1, A2, B2 — in your browser. No upload, no re-rendering, no account.',
    blurb: 'Alternate pages from two PDFs into one ordered document.',
    intro:
      'Made for scanned spreads, invoices with their receipts, or two versions of a form. The longer file keeps its extra pages at the end.',
    category: 'organize',
    icon: 'merge',
    keywords: ['interleave pdf pages', 'alternate pdf pages', 'combine pdfs page by page', 'private pdf tool'],
    steps: [
      { title: 'Add two PDFs', body: 'Drop the two files in the order you want them to alternate.' },
      { title: 'Interleave', body: 'PDFNest copies page 1 from each file, then page 2 from each, and so on.' },
      { title: 'Download', body: 'One combined PDF is saved to your device.' },
    ],
    faqs: [
      {
        q: 'What if the PDFs have different page counts?',
        a: 'The shorter file simply runs out. Remaining pages from the longer file are appended in their original order.',
      },
      {
        q: 'Can I interleave more than two files?',
        a: 'This tool handles two files. Merge groups first, then interleave the two results if you need a larger rotation.',
      },
      {
        q: 'Is quality preserved?',
        a: 'Yes. Pages are copied rather than re-encoded, so text and images are unchanged.',
      },
      {
        q: 'Is anything uploaded?',
        a: 'No. Both files stay in this browser tab.',
      },
    ],
    related: ['merge-pdf', 'organize-pdf', 'reverse-pdf-pages'],
  },
  {
    slug: 'booklet-pdf',
    amount: 0,
    name: 'Booklet',
    h1: 'Make a printable booklet',
    metaTitle: 'Booklet Maker — Impose Pages for Print & Fold',
    metaDescription:
      'Reorder PDF pages for saddle-stitch booklet printing: double-sided sheets you fold and staple. Pages are padded to a multiple of four. Free, no upload.',
    blurb: 'Impose your pages two-up on double-width sheets so a folded stack reads in order, ready to staple.',
    intro:
      'Booklet imposition flips the page order so that when you print double-sided, fold each sheet in half, and staple on the fold, the pages read 1, 2, 3… in order. Page counts are padded with blanks to a multiple of four. Print at actual size (100%) with “flip on short edge” for landscape sheets.',
    category: 'organize',
    icon: 'booklet',
    keywords: ['booklet pdf', 'booklet imposition', 'print booklet from pdf', 'saddle stitch pdf', 'foldable pdf booklet'],
    steps: [
      { title: 'Add your PDF', body: 'Drop in the finished document. Page size is kept; sheets become twice as wide.' },
      { title: 'Impose booklet', body: 'PDFNest pads to a multiple of four pages and pairs pages side by side in print order.' },
      { title: 'Print, fold, staple', body: 'Print double-sided at 100% (flip on short edge), fold each sheet in half, and staple along the fold.' },
    ],
    faqs: [
      {
        q: 'How do I print the booklet?',
        a: 'Use your printer’s double-sided option at actual size (100%, no “fit to page”), set to flip on the short edge for these landscape sheets. Then fold every sheet in half with the printed cover outside and staple through the fold.',
      },
      {
        q: 'Why were blank pages added?',
        a: 'A folded booklet always needs a multiple of four pages (four pages per physical sheet). Missing pages are padded with blanks at the end, which land inside the back cover and centre spread where they belong.',
      },
      {
        q: 'Will my pages shrink?',
        a: 'Each source page is scaled to fit its half sheet preserving aspect ratio. If your pages vary in size, they are fitted to the first page’s height — check the print preview at 100% before committing paper.',
      },
      {
        q: 'Is anything uploaded?',
        a: 'No. Imposition copies pages with pdf-lib inside your browser tab and downloads the booklet PDF locally.',
      },
    ],
    related: ['n-up-pdf', 'merge-pdf', 'split-pdf'],
  },
  {
    slug: 'split-by-bookmarks',
    amount: 0,
    name: 'Split PDF by Bookmarks',
    h1: 'Split a PDF by its bookmarks',
    metaTitle: 'Split PDF by Bookmarks Online — Free & Private',
    metaDescription: 'Split a PDF into one file per bookmark without uploading it. PDFNest reads the outline in your browser and zips each chapter separately. Free and private.',
    blurb: 'Turn a bookmarked PDF into one tidy file per chapter or section, automatically.',
    intro: 'Drop in a PDF that has bookmarks. PDFNest reads its outline locally and cuts one PDF per bookmark — each running up to the page before the next bookmark.',
    category: 'organize',
    icon: 'split',
    keywords: ['split pdf by bookmarks', 'split pdf by outline', 'split pdf chapters', 'split by bookmarks without upload'],
    steps: [
      { title: 'Add a bookmarked PDF', body: 'Drop in a PDF with an outline (bookmarks). PDFNest scans it in this tab and lists every bookmark with its page.' },
      { title: 'Review the bookmarks', body: 'Each bookmark starts a new part that runs to the page before the next bookmark. Parts are named after their bookmark titles.' },
      { title: 'Download the ZIP', body: 'All parts arrive in one ZIP, and each PDF is also listed individually. The original file is never modified.' },
    ],
    faqs: [
      { q: 'What if my PDF has no bookmarks?', a: 'Then there is nothing to split by. Use Split PDF and choose manual page ranges instead.' },
      { q: 'How are the parts named?', a: 'From the bookmark titles, with unsafe file-name characters replaced. Duplicate titles get a number suffix (-2, -3, …).' },
      { q: 'What happens to pages before the first bookmark?', a: 'They are not included in any part, since no bookmark covers them. The tool flags this before you run it.' },
      { q: 'Does splitting reduce quality, and is anything uploaded?', a: 'No to both. Pages are copied, not re-rendered, and everything runs in your browser tab.' },
    ],
    related: ['split-pdf', 'extract-pdf-pages', 'organize-pdf'],
  },
  {
    slug: 'split-by-text',
    amount: 0,
    name: 'Split PDF by Text',
    h1: 'Split a PDF by text on the page',
    metaTitle: 'Split PDF by Text Online — Free & Private',
    metaDescription: 'Split a PDF before each page containing text you choose, without uploading it. PDFNest finds matching pages in your browser and zips each part. Free and private.',
    blurb: 'Cut a PDF into parts at every page that contains a heading or phrase you pick.',
    intro: 'Drop in a searchable PDF and type the text a new part should start with. PDFNest scans the text layer locally and starts a new PDF before each matching page — pages before the first match stay together as part 1 unless you choose otherwise.',
    category: 'organize',
    icon: 'split',
    keywords: ['split pdf by text', 'split pdf by content', 'split pdf at headings', 'split by text without upload'],
    steps: [
      { title: 'Add a searchable PDF', body: 'Drop in a PDF with a text layer. Scanned pages without text cannot be searched, so make those searchable first.' },
      { title: 'Type the marker text', body: 'Enter a heading or phrase. Each page containing it starts a new part — match anywhere on the page, or a whole exact line, with optional case-sensitive matching.' },
      { title: 'Download the ZIP', body: 'All parts arrive in one ZIP named name-part-1.pdf, name-part-2.pdf, … The original file is never modified.' },
    ],
    faqs: [
      { q: 'What text should I search for?', a: 'Any heading or phrase at the top of each section you want to separate, such as “Chapter 1”. Use Exact line when that text sits on a line by itself.' },
      { q: 'What happens to pages before the first match?', a: 'By default they stay together as part 1. Tick “Start the first part at the first match” to leave them out instead.' },
      { q: 'Why does my scanned PDF find nothing?', a: 'Scans are pictures with no text layer to search. Run Make PDF Searchable (OCR) first, then split the searchable copy.' },
      { q: 'Is anything uploaded?', a: 'No. Text search and splitting run in your browser tab.' },
    ],
    related: ['split-pdf', 'split-by-bookmarks', 'extract-pdf-pages'],
  },
] as const satisfies readonly Tool[];
