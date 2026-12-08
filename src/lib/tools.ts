export type ToolCategory = 'organize' | 'edit' | 'convert' | 'optimize' | 'secure';

export type ToolIconName =
  | 'merge'
  | 'split'
  | 'organize'
  | 'page-numbers'
  | 'watermark'
  | 'images-to-pdf'
  | 'pdf-to-images'
  | 'compress'
  | 'rotate'
  | 'extract-pages'
  | 'delete-pages'
  | 'crop'
  | 'sign'
  | 'header-footer'
  | 'clean-pdf'
  | 'pdf-to-text'
  | 'pdf-to-word'
  | 'docx-to-pdf'
  | 'n-up'
  | 'metadata'
  | 'page-size'
  | 'repair'
  | 'flatten'
  | 'pdf-to-pdfa'
  | 'redact'
  | 'annotate'
  | 'protect'
  | 'unlock'
  | 'pdf-to-excel'
  | 'pdf-to-powerpoint'
  | 'excel-to-pdf'
  | 'powerpoint-to-pdf'
  | 'html-to-pdf'
  | 'text-to-pdf'
  | 'markdown-to-pdf'
  | 'scan-to-pdf';

export type Faq = {
  q: string;
  a: string;
};

export type Tool = {
  slug: string;
  name: string;
  h1: string;
  metaTitle: string;
  metaDescription: string;
  blurb: string;
  intro: string;
  category: ToolCategory;
  icon: ToolIconName;
  /** Price in USD. Every tool is 0 (free forever); future paid tools can set this later. */
  amount: number;
  keywords: string[];
  steps: Array<{ title: string; body: string }>;
  faqs: Faq[];
  related: string[];
};

export const TOOL_CATEGORIES: Record<ToolCategory, { label: string; description: string }> = {
  organize: {
    label: 'Organize',
    description: 'Combine, split, and reorder pages.',
  },
  edit: {
    label: 'Edit',
    description: 'Add numbering and visible marks.',
  },
  convert: {
    label: 'Convert',
    description: 'Move cleanly between PDFs and images.',
  },
  optimize: {
    label: 'Optimize',
    description: 'Make heavy files easier to send.',
  },
  secure: {
    label: 'Privacy & safety',
    description: 'Strip metadata, hidden extras, and prepare a file for sharing.',
  },
};

export const TOOLS: Tool[] = [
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
    related: ['split-pdf', 'organize-pdf', 'compress-pdf'],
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
    related: ['merge-pdf', 'extract-pdf-pages', 'organize-pdf'],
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
    slug: 'edit-pdf-metadata',
    amount: 0,
    name: 'Edit Metadata',
    h1: 'View and edit PDF metadata',
    metaTitle: 'Edit PDF Metadata Online — Title, Author, Keywords',
    metaDescription:
      'See and change the title, author, subject, keywords, creator, and producer stored in a PDF. Remove stale XMP metadata. Runs locally in your browser.',
    blurb: 'Fix the title, author, and keywords inside a PDF before sharing it.',
    intro:
      'See what the file says about itself, then correct it. The new metadata is written into a copy on your device — the original is untouched.',
    category: 'edit',
    icon: 'metadata',
    keywords: [
      'edit pdf metadata',
      'change pdf title',
      'pdf author',
      'pdf properties editor',
      'pdf keywords',
      'remove xmp metadata',
    ],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in the file and read the metadata it currently carries.',
      },
      {
        title: 'Correct the fields',
        body: 'Edit the title, author, subject, keywords, creator, and producer. Clear a field to remove that value.',
      },
      {
        title: 'Save a copy',
        body: 'Download the updated PDF. Page content and page order are unchanged.',
      },
    ],
    faqs: [
      {
        q: 'Does this remove metadata?',
        a: 'It rewrites the editable fields, so clearing a field removes that value. The stale XMP stream is also removed so readers show one set of values. To strip comments, attachments, scripts, and bookmarks too, use Clean PDF.',
      },
      {
        q: 'Is the file uploaded?',
        a: 'No. The PDF is read and rewritten with pdf-lib inside your browser tab. There is no upload endpoint.',
      },
      {
        q: 'Why does my reader still show the old author?',
        a: 'Some readers cache document properties or prefer a preview generated earlier. Close and reopen the file. If the PDF is digitally signed, changing metadata also invalidates the signature by design.',
      },
      {
        q: 'Can I edit a password-protected PDF?',
        a: 'No. Remove the password with the app that created it first, then edit the metadata here.',
      },
    ],
    related: ['clean-pdf', 'pdf-to-word', 'compress-pdf'],
  },
  {
    slug: 'add-page-numbers-to-pdf',
    amount: 0,
    name: 'Page numbers',
    h1: 'Add page numbers to a PDF',
    metaTitle: 'Add Page Numbers to PDF Online — Free',
    metaDescription:
      'Add clean page numbers to any PDF in your browser. Pick the corner, format, starting number, and size. No uploads, no account, free to use.',
    blurb: 'Add clean, consistent numbering to any PDF. Pick the corner, format, and starting number.',
    intro:
      'Put a number on every page — bottom center, top right, wherever it belongs. Choose a format and PDFNest stamps it on top of the existing page.',
    category: 'edit',
    icon: 'page-numbers',
    keywords: ['add page numbers to pdf', 'pdf page numbering', 'number pdf pages', 'pdf page numbers without upload'],
    steps: [
      {
        title: 'Load one PDF',
        body: 'Drop the document into the tool. PDFNest reads its page count and shows you the options.',
      },
      {
        title: 'Style the numbering',
        body: 'Choose a corner, a format such as “2 of 12”, the starting number, text size, and margin.',
      },
      {
        title: 'Download the numbered file',
        body: 'Numbers are drawn on top of each page. The original text and images are left exactly as they were.',
      },
    ],
    faqs: [
      {
        q: 'Can I skip the cover page?',
        a: 'Yes. Turn on “Skip the first page” and the cover stays clean. The pages after it keep the numbering sequence you selected.',
      },
      {
        q: 'Can I start numbering at a number other than 1?',
        a: 'Yes. Set the starting number to anything from 1 to 9999, which is useful when a PDF is only one chapter of a larger document.',
      },
      {
        q: 'Does this change the text layer of my PDF?',
        a: 'No. Page numbers are added as a new text layer on top of each page. Existing text remains selectable and searchable.',
      },
    ],
    related: ['watermark-pdf', 'organize-pdf', 'merge-pdf'],
  },
  {
    slug: 'watermark-pdf',
    amount: 0,
    name: 'Watermark PDF',
    h1: 'Watermark a PDF',
    metaTitle: 'Add Watermark to PDF Online — Free & Private',
    metaDescription:
      'Stamp DRAFT, CONFIDENTIAL, or your company name across a PDF in your browser. Control opacity, angle, size, and pages. No uploads, free to start.',
    blurb: 'Mark drafts, contracts, and confidential files with a visible text watermark.',
    intro:
      'Type your mark, choose its weight and placement, and apply it to every page or just the cover. Nothing leaves your device.',
    category: 'edit',
    icon: 'watermark',
    keywords: ['watermark pdf', 'add confidential watermark', 'draft watermark pdf', 'watermark pdf without upload'],
    steps: [
      {
        title: 'Load your PDF',
        body: 'Drop in the document. The watermark is previewed through the settings, not uploaded anywhere.',
      },
      {
        title: 'Set the mark',
        body: 'Enter the text, then tune the color, opacity, size, and layout. Use a diagonal stamp for drafts or a repeating tile for stronger coverage.',
      },
      {
        title: 'Download the marked copy',
        body: 'PDFNest draws the watermark into a new copy of the PDF. The original file is never modified.',
      },
    ],
    faqs: [
      {
        q: 'Is a watermark a form of security?',
        a: 'No. A visible watermark discourages casual sharing and makes a document’s status clear, but it is not encryption or DRM. Someone with a PDF editor can still remove it.',
      },
      {
        q: 'Will the watermark cover my text?',
        a: 'It sits on top of the page with adjustable opacity. Keep it light (10–15%) for readability, or heavier for drafts you want to be unmistakably marked.',
      },
      {
        q: 'Can I watermark only the first page?',
        a: 'Yes. Choose “First page only” for a cover stamp, or “Every page” to mark the whole document.',
      },
    ],
    related: ['sign-pdf', 'add-page-numbers-to-pdf', 'compress-pdf'],
  },
  {
    slug: 'jpg-to-pdf',
    amount: 0,
    name: 'JPG to PDF',
    h1: 'Convert JPG images to PDF',
    metaTitle: 'JPG to PDF Converter — Free Online, No Upload',
    metaDescription:
      'Combine JPG, PNG, or WebP images into one tidy PDF. Choose the page size, orientation, and margins — all in your browser, with no uploads.',
    blurb: 'Turn a pile of JPGs, PNGs, or phone photos into one neatly sized PDF.',
    intro:
      'Drop in your images, arrange the order, and build a single PDF with consistent pages. No scanning app or account required.',
    category: 'convert',
    icon: 'images-to-pdf',
    keywords: ['images to pdf', 'jpg to pdf', 'png to pdf', 'photos to pdf without upload'],
    steps: [
      {
        title: 'Add your images',
        body: 'Drop JPG, PNG, or WebP files. Use the arrows to set the order they should appear in the PDF.',
      },
      {
        title: 'Choose a page setup',
        body: 'Use A4 or Letter for printing, auto-fit for a scrapbook, and pick margins that give each image room.',
      },
      {
        title: 'Download the PDF',
        body: 'Each image becomes one page, centered and scaled to fit. The file is built locally and saved to your device.',
      },
    ],
    faqs: [
      {
        q: 'Which image formats are supported?',
        a: 'JPG, PNG, and WebP. iPhone HEIC files are not decoded by most browsers, so export them as JPG first. GIF and SVG are not supported.',
      },
      {
        q: 'Will my photos keep their quality?',
        a: 'JPG and PNG data is embedded as-is, so quality is preserved apart from normal PDF storage. Images are scaled to fit the page but never upscaled beyond their original pixels.',
      },
      {
        q: 'Can I make one PDF per image?',
        a: 'This tool makes a single PDF. If you need separate PDFs, create them in batches or use Split PDF afterwards to separate pages.',
      },
    ],
    related: ['pdf-to-jpg', 'merge-pdf', 'compress-pdf'],
  },
  {
    slug: 'pdf-to-jpg',
    amount: 0,
    name: 'PDF to JPG',
    h1: 'Convert PDF pages to JPG images',
    metaTitle: 'PDF to JPG Converter — Free Online, No Upload',
    metaDescription:
      'Export PDF pages as sharp JPG or PNG images right in your browser. Choose the resolution and pages, then download a ZIP. No uploads.',
    blurb: 'Export pages as crisp JPGs or PNGs for slides, websites, and quick previews.',
    intro:
      'Render the pages you need at the resolution you need, then download a tidy ZIP of images. The PDF stays on your device throughout.',
    category: 'convert',
    icon: 'pdf-to-images',
    keywords: ['pdf to jpg', 'pdf to png', 'convert pdf pages to images', 'pdf to image without upload'],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in one document and tell PDFNest which pages you want, or leave the field blank for all of them.',
      },
      {
        title: 'Pick a format and resolution',
        body: 'PNG is sharp for text and screenshots. JPG is smaller for photos. 150 DPI is a good default; 300 DPI is for print.',
      },
      {
        title: 'Download the ZIP',
        body: 'Pages render one at a time in your browser and download together as a ZIP. No server queue, no waiting for an email.',
      },
    ],
    faqs: [
      {
        q: 'What resolution should I choose?',
        a: 'Use 150 DPI for slides, docs, and web previews. Use 300 DPI when the images need to be printed. Higher DPI means larger files and more memory use.',
      },
      {
        q: 'Will annotations and form fields appear?',
        a: 'Pages are rendered as you see them in a browser PDF viewer, including most annotations. Hidden layers and some interactive form behavior may differ.',
      },
      {
        q: 'How many pages can I export at once?',
        a: 'It depends on your device memory. A few dozen pages at 300 DPI usually works on a modern laptop. If a large export fails, try a lower DPI or split the PDF into smaller parts.',
      },
    ],
    related: ['jpg-to-pdf', 'split-pdf', 'compress-pdf'],
  },
  {
    slug: 'compress-pdf',
    amount: 0,
    name: 'Compress PDF',
    h1: 'Compress a PDF',
    metaTitle: 'Compress PDF Online — Reduce PDF File Size Free',
    metaDescription:
      'Shrink image-heavy PDFs in your browser. Choose a compression level and see the size before and after. Private, free to start, no uploads.',
    blurb: 'Shrink image-heavy scans and slide exports. Choose how much quality to trade.',
    intro:
      'Reduce the size of scans, photo-heavy reports, and slide exports. PDFNest re-renders each page as a compressed image and rebuilds the PDF locally.',
    category: 'optimize',
    icon: 'compress',
    keywords: ['compress pdf', 'reduce pdf size', 'shrink pdf without upload', 'pdf compressor private'],
    steps: [
      {
        title: 'Load your PDF',
        body: 'Drop in the oversized file. Scans and image-heavy documents respond best to this kind of compression.',
      },
      {
        title: 'Choose a level',
        body: 'Light keeps documents crisp. Balanced is the everyday option. Strong is for email limits and rough previews.',
      },
      {
        title: 'Compare and download',
        body: 'PDFNest shows the before and after size. If the result is not smaller, keep your original — the tool tells you.',
      },
    ],
    faqs: [
      {
        q: 'Will my text stay selectable after compression?',
        a: 'No. This compressor rasterizes pages, so text becomes part of an image. That is what makes it effective on scans, but it also means searchable text will be lost. Keep the original for archiving.',
      },
      {
        q: 'Why did my file get bigger?',
        a: 'A PDF that is already optimized may not benefit from re-rendering at the chosen settings. Try a stronger level, or keep the original. PDFNest will tell you when the output is larger.',
      },
      {
        q: 'Is compression done on your servers?',
        a: 'No. Rendering and rebuilding happen in your browser using pdf.js and pdf-lib. The file never travels over the network.',
      },
    ],
    related: ['merge-pdf', 'resize-pdf', 'split-pdf'],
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
    related: ['organize-pdf', 'crop-pdf', 'merge-pdf'],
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
    related: ['extract-pdf-pages', 'organize-pdf', 'split-pdf'],
  },
  {
    slug: 'crop-pdf',
    amount: 0,
    name: 'Crop PDF',
    h1: 'Crop PDF margins',
    metaTitle: 'Crop PDF Online — Free & Private',
    metaDescription:
      'Trim scanner borders and excessive white space from every PDF page. Choose margins in mm, inches, or points and download instantly. No uploads.',
    blurb: 'Trim scanner borders and dead white space so the page is all content.',
    intro:
      'Set a margin for each side and PDFNest applies it to every page. Margins are available in millimetres, inches, or PDF points.',
    category: 'edit',
    icon: 'crop',
    keywords: ['crop pdf', 'trim pdf margins', 'crop pdf without upload', 'remove white border pdf'],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in the document with scanner borders or wide margins.',
      },
      {
        title: 'Set the crop',
        body: 'Choose a unit, then enter top, right, bottom, and left margins. Presets speed up common trims.',
      },
      {
        title: 'Download the trimmed file',
        body: 'The page’s visible area is reduced with a CropBox. Content is not re-encoded.',
      },
    ],
    faqs: [
      {
        q: 'Does cropping delete the hidden content?',
        a: 'No. A CropBox changes the visible page area. Content outside the box still exists in the file. Use Clean PDF if you need to strip metadata, not for redaction.',
      },
      {
        q: 'Will it work on rotated pages?',
        a: 'Yes. PDFNest accounts for page rotation so the margin you type is the margin you see.',
      },
      {
        q: 'Can I crop different pages differently?',
        a: 'This tool applies one margin set to every page, which is what scanner borders usually need. Split the PDF first if pages require different crops.',
      },
    ],
    related: ['rotate-pdf', 'resize-pdf', 'organize-pdf'],
  },
  {
    slug: 'add-header-footer-to-pdf',
    amount: 0,
    name: 'Header & footer',
    h1: 'Add a header or footer to a PDF',
    metaTitle: 'Add Header & Footer to PDF Online — Free',
    metaDescription:
      'Add a document title, date, confidentiality note, and page numbers to every PDF page. Use simple tokens, pick a position, and download privately.',
    blurb: 'Put a title, date, or page numbering in the margins — with smart tokens.',
    intro:
      'Add text to the top or bottom margin of every page. Tokens such as {page}, {pages}, {title}, and {date} fill themselves in.',
    category: 'edit',
    icon: 'header-footer',
    keywords: ['pdf header footer', 'add header to pdf', 'add footer to pdf', 'pdf page numbers footer'],
    steps: [
      {
        title: 'Load one PDF',
        body: 'Drop in the document and decide whether you need a header, a footer, or both.',
      },
      {
        title: 'Write the text',
        body: 'Use tokens for page numbers, total pages, the document title, and today’s date. Choose left, center, or right.',
      },
      {
        title: 'Download the marked copy',
        body: 'Text is drawn as a new layer. Existing page content is untouched.',
      },
    ],
    faqs: [
      {
        q: 'What tokens are available?',
        a: '{page} is the current number, {pages} is the total, {title} is the PDF filename, and {date} is today’s date in your browser locale.',
      },
      {
        q: 'Can I start numbering at a different number?',
        a: 'Yes. Set the starting number in the options. This is useful when the PDF is one chapter of a larger document.',
      },
      {
        q: 'Can I skip the cover page?',
        a: 'Yes. Turn on “Skip the first page”. The header and footer are omitted from page one and numbering continues on the rest.',
      },
    ],
    related: ['add-page-numbers-to-pdf', 'watermark-pdf', 'sign-pdf'],
  },
  {
    slug: 'sign-pdf',
    amount: 0,
    name: 'Sign PDF',
    h1: 'Sign a PDF',
    metaTitle: 'Sign PDF Online — Free, Private, No Upload',
    metaDescription:
      'Draw or type a signature and place it on a PDF page. Choose the page, corner, and size. The signature is added locally, with no upload or account.',
    blurb: 'Draw or type a signature and place it on the page — locally and in seconds.',
    intro:
      'Draw with a finger, stylus, or mouse, or type your name. Place the signature on the first, last, or every page, with full control of size and corner.',
    category: 'edit',
    icon: 'sign',
    keywords: ['sign pdf', 'add signature to pdf', 'fill and sign pdf', 'sign pdf without upload'],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in the document that needs a signature.',
      },
      {
        title: 'Make your signature',
        body: 'Draw inside the box or type your name. Trimmed transparent ink is added to the page, not a screenshot of the whole pad.',
      },
      {
        title: 'Place and download',
        body: 'Choose the page, corner, width, and margin. Download the signed copy.',
      },
    ],
    faqs: [
      {
        q: 'Is this a legally certified e-signature?',
        a: 'No. This is a visual signature. It does not include a certificate, identity check, or audit trail. Use a dedicated e-signature service where legal proof of identity is required.',
      },
      {
        q: 'Does my signature get uploaded?',
        a: 'No. It is drawn on a canvas in your browser and embedded into the PDF with pdf-lib. The document and signature never leave the tab.',
      },
      {
        q: 'Can I sign every page?',
        a: 'Yes. Choose “Every page”. Most people use the last page or a specific signature line; placement controls let you get close without a visual drag editor.',
      },
    ],
    related: ['add-header-footer-to-pdf', 'watermark-pdf', 'add-page-numbers-to-pdf'],
  },
  {
    slug: 'clean-pdf',
    amount: 0,
    name: 'Clean PDF',
    h1: 'Remove PDF metadata and hidden extras',
    metaTitle: 'Clean PDF Metadata & Hidden Data — Free',
    metaDescription:
      'See what hidden data a PDF carries and strip author metadata, annotations, attachments, scripts, and bookmarks. All locally in your browser.',
    blurb: 'See the author, app, and annotations hiding in a PDF — then strip them.',
    intro:
      'Check what the file says about you, then remove metadata, comments, attachments, scripts, and navigation extras before sending it on.',
    category: 'secure',
    icon: 'clean-pdf',
    keywords: ['remove pdf metadata', 'pdf author metadata', 'sanitize pdf', 'clean pdf before sharing'],
    steps: [
      {
        title: 'Load the PDF',
        body: 'PDFNest shows the title, author, creator app, producer, and annotation count it can see.',
      },
      {
        title: 'Choose what to remove',
        body: 'Metadata is always removed. Toggle annotations, attachments and scripts, bookmarks, or form fields.',
      },
      {
        title: 'Download the clean copy',
        body: 'Visible page content stays intact. The new file is written locally.',
      },
    ],
    faqs: [
      {
        q: 'Is this the same as redaction?',
        a: 'No. Cleaning removes metadata and optional extras. It does not remove text or images from the visible page. A black rectangle drawn over text does not hide the text underneath.',
      },
      {
        q: 'Why remove PDF metadata?',
        a: 'Author names, company names, software versions, and original file paths can travel with a PDF. Removing them reduces accidental information sharing.',
      },
      {
        q: 'Will removing annotations delete visible content?',
        a: 'Comment, highlight, and note annotations are removed. Page content, including any text those annotations covered, remains.',
      },
    ],
    related: ['edit-pdf-metadata', 'compress-pdf', 'pdf-to-word'],
  },
  {
    slug: 'pdf-to-text',
    amount: 0,
    name: 'PDF to text',
    h1: 'Convert a PDF to text or Markdown',
    metaTitle: 'PDF to Text Converter — Free Online, No Upload',
    metaDescription:
      'Extract selectable text from a PDF into TXT or Markdown. Choose pages, preview the result, and copy or download. Everything runs in your browser.',
    blurb: 'Pull clean text or Markdown out of a PDF, with a preview and copy button.',
    intro:
      'Extract the text layer into plain text or Markdown. Keep page markers if you need them, preview the result, and copy without downloading.',
    category: 'convert',
    icon: 'pdf-to-text',
    keywords: ['pdf to text', 'pdf to markdown', 'extract text from pdf', 'pdf text converter private'],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in a PDF with selectable text. Scans need OCR first.',
      },
      {
        title: 'Pick TXT or Markdown',
        body: 'Choose pages, add page markers if useful, and decide on the output format.',
      },
      {
        title: 'Preview, copy, or download',
        body: 'The text is read locally with pdf.js. Copy a preview or save the file.',
      },
    ],
    faqs: [
      {
        q: 'Why is the text empty?',
        a: 'The PDF is probably a scan. Scanned pages are images without a text layer. PDFNest does not send your document to a remote OCR service.',
      },
      {
        q: 'Does it preserve columns and tables?',
        a: 'It groups text by visual lines, but complex columns and tables may not keep their exact structure. Markdown output is intentionally simple.',
      },
      {
        q: 'Can I copy the text without downloading?',
        a: 'Yes. After extraction, a quick preview appears with a Copy button for the first part of the result. Download the file for everything.',
      },
    ],
    related: ['pdf-to-word', 'docx-to-pdf', 'clean-pdf'],
  },
  {
    slug: 'pdf-to-word',
    amount: 0,
    name: 'PDF to Word',
    h1: 'Convert a PDF to an editable Word file',
    metaTitle: 'PDF to Word Converter — Free Online, No Upload',
    metaDescription:
      'Turn the text layer of a PDF into an editable .docx. Choose pages and keep page breaks. Text-first, honest about layout, and never uploaded.',
    blurb: 'Create an editable .docx from a PDF text layer — no upload, no account.',
    intro:
      'Build a clean Word document from the PDF’s text layer. Paragraphs and page breaks are preserved; complex layouts and images are not.',
    category: 'convert',
    icon: 'pdf-to-word',
    keywords: ['pdf to word', 'pdf to docx', 'convert pdf to editable word', 'pdf to word without upload'],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in a text-based PDF. Scans without OCR will not produce editable text.',
      },
      {
        title: 'Choose pages',
        body: 'Convert the whole document or only the pages you need. Keep page breaks if it helps.',
      },
      {
        title: 'Download the .docx',
        body: 'Word or Google Docs can open the file. Review formatting before sharing.',
      },
    ],
    faqs: [
      {
        q: 'Will the layout match the PDF exactly?',
        a: 'No. This is a text-first converter. It preserves reading order, paragraphs, and optional page breaks. Columns, tables, images, and exact fonts may differ. That trade-off keeps the conversion private and instant.',
      },
      {
        q: 'Can it convert scanned PDFs?',
        a: 'Not without OCR. If there is no text layer, PDFNest tells you instead of creating an empty document.',
      },
      {
        q: 'Is the .docx editable?',
        a: 'Yes. It is a real Office Open XML document, not a renamed HTML file. Word, LibreOffice, Pages, and Google Docs can open it.',
      },
    ],
    related: ['pdf-to-text', 'docx-to-pdf', 'clean-pdf'],
  },
  {
    slug: 'docx-to-pdf',
    amount: 0,
    name: 'Word to PDF',
    h1: 'Convert a Word .docx file to PDF',
    metaTitle: 'Word to PDF Converter — Free, Private, No Upload',
    metaDescription:
      'Convert Word .docx files to PDF in your browser. Choose A4 or Letter, margins, and text size. Text, headings, lists, and simple tables are kept. Your file is never uploaded.',
    blurb: 'Turn a .docx into a clean PDF without uploading it or installing Office.',
    intro:
      'A text-first Word to PDF converter. Headings, paragraphs, lists, and simple tables become readable PDF pages, built locally in this tab.',
    category: 'convert',
    icon: 'docx-to-pdf',
    keywords: [
      'word to pdf',
      'docx to pdf',
      'convert word to pdf',
      'word to pdf without upload',
      'private docx to pdf converter',
    ],
    steps: [
      {
        title: 'Drop in a .docx',
        body: 'Choose a modern Word document. Legacy .doc files need to be saved as .docx first.',
      },
      {
        title: 'Set the page',
        body: 'Pick A4 or Letter, a comfortable margin, and a body text size.',
      },
      {
        title: 'Download the PDF',
        body: 'The PDF is assembled in your browser. Nothing is sent to a server.',
      },
    ],
    faqs: [
      {
        q: 'Will the PDF look exactly like the Word document?',
        a: 'No. This is a text-first converter. It keeps headings, paragraphs, lists, and simple tables, but not images, columns, exact fonts, or page art. Use Word or Google Docs when visual fidelity is essential.',
      },
      {
        q: 'Can I convert .doc files?',
        a: 'Not directly. Open the file in Word, LibreOffice, or Google Docs and save it as .docx, then drop it here.',
      },
      {
        q: 'Are my documents uploaded?',
        a: 'No. The .docx is unzipped and rebuilt as a PDF inside your browser tab. There is no upload endpoint and no account.',
      },
    ],
    related: ['pdf-to-word', 'merge-pdf', 'compress-pdf'],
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
    related: ['organize-pdf', 'rotate-pdf', 'crop-pdf'],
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
    related: ['organize-pdf', 'split-pdf', 'merge-pdf'],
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
    slug: 'fill-pdf-forms',
    amount: 0,
    name: 'Fill PDF forms',
    h1: 'Fill a PDF form in your browser',
    metaTitle: 'Fill PDF Forms Online — Free & Private',
    metaDescription:
      'Fill AcroForm fields in a PDF locally and download a filled or flattened copy. No upload, no account, no watermark.',
    blurb: 'Type into a fillable PDF and save a finished copy — or flatten the answers.',
    intro:
      'We read the form fields in your browser, let you fill them, and rebuild the PDF locally. The original file is never changed.',
    category: 'edit',
    icon: 'page-numbers',
    keywords: ['fill pdf form online', 'edit acroform', 'fillable pdf form', 'flatten pdf form', 'private pdf tool'],
    steps: [
      { title: 'Add a fillable PDF', body: 'Drop a PDF with AcroForm fields. We list the fields we can fill.' },
      { title: 'Fill the fields', body: 'Enter text, tick checkboxes, or choose options. Decide whether to flatten the answers.' },
      { title: 'Download', body: 'A new PDF is saved to your device. Your original stays untouched.' },
    ],
    faqs: [
      { q: 'What kinds of fields can I fill?', a: 'Text boxes, checkboxes, dropdowns, and radio groups in standard AcroForm PDFs.' },
      { q: 'What is flattening?', a: 'Flattening draws the answers into the page so they cannot be edited again. Turn it off if the recipient needs editable fields.' },
      { q: 'Why are no fields listed?', a: 'Scanned forms and XFA forms do not expose editable fields to browser libraries. You can still use the Edit action on the file card.' },
      { q: 'Is the PDF uploaded?', a: 'No. Form reading and filling run inside this tab.' },
    ],
    related: ['sign-pdf', 'add-header-footer-to-pdf', 'clean-pdf'],
  },
  {
    slug: 'make-pdf-searchable',
    amount: 0,
    name: 'Make PDF searchable',
    h1: 'Add a searchable text layer to a scan',
    metaTitle: 'Make a Scanned PDF Searchable — Free & Private',
    metaDescription:
      'Run OCR on every page and add an invisible text layer so scanned PDFs become searchable and copyable — locally, with no upload.',
    blurb: 'Turn a scan into a searchable PDF without changing how it looks.',
    intro:
      'Each page is recognised locally with tesseract.js. The recognised words are added as invisible text on top of the original image.',
    category: 'convert',
    icon: 'pdf-to-text',
    keywords: ['make pdf searchable', 'ocr pdf free', 'searchable scanned pdf', 'invisible text layer', 'private ocr'],
    steps: [
      { title: 'Add a scanned PDF', body: 'Drop a scan or image-only PDF. The pages stay on your device.' },
      { title: 'Recognise every page', body: 'Local OCR reads each page and an invisible text layer is added over the original.' },
      { title: 'Download', body: 'Search and copy words in the new PDF. The picture on the page is unchanged.' },
    ],
    faqs: [
      { q: 'Does this change the look of my scan?', a: 'No. The original page image stays exactly as it is; only invisible text is added.' },
      { q: 'Which languages work?', a: 'The bundled English model is included. Latin text works best; other scripts are not supported yet.' },
      { q: 'Is OCR free?', a: 'Yes. The worker, core, and English model are served locally, so there is no per-page fee or upload.' },
      { q: 'Can I edit the recognised text?', a: 'Open the result card and choose Edit to change visible lines, or use PDF to Text for a plain-text copy.' },
    ],
    related: ['pdf-to-text', 'pdf-to-word', 'clean-pdf'],
  },

  {
    slug: 'grayscale-pdf',
    amount: 0,
    name: 'Grayscale PDF',
    h1: 'Convert a PDF to grayscale',
    metaTitle: 'Convert PDF to Grayscale Online — Free & Private',
    metaDescription:
      'Turn a colour scan or photo-heavy PDF into a grayscale document in your browser. No upload, no account, no watermark.',
    blurb: 'Turn colour pages into clean grayscale, one page at a time.',
    intro:
      'Useful for printing, archives, and documents where colour adds noise. Each page is rebuilt as a grayscale JPEG.',
    category: 'optimize',
    icon: 'compress',
    keywords: ['grayscale pdf', 'black and white pdf', 'convert pdf to grayscale', 'private pdf tool'],
    steps: [
      { title: 'Add a PDF', body: 'Drop a colour scan or image-heavy document. It stays on your device.' },
      { title: 'Convert', body: 'Every page is rendered and converted to grayscale locally.' },
      { title: 'Download', body: 'Save the grayscale copy. Your original is untouched.' },
    ],
    faqs: [
      { q: 'Does grayscale keep text selectable?', a: 'No. Pages are rebuilt as images, so text becomes pixels. Keep the original if you need to search or copy words.' },
      { q: 'Will it reduce file size?', a: 'Often, but not always. Very detailed pages can stay large after JPEG encoding.' },
      { q: 'Is the PDF uploaded?', a: 'No. Rendering and encoding run inside this browser tab.' },
    ],
    related: ['compress-pdf', 'pdf-to-jpg', 'clean-pdf'],
  },
  {
    slug: 'add-page-labels',
    amount: 0,
    name: 'Add page labels',
    h1: 'Add roman numerals and custom page numbers',
    metaTitle: 'Add PDF Page Labels Online — Free & Private',
    metaDescription:
      'Label front matter i, ii, iii and start main numbering wherever you want. Page labels run locally in your browser.',
    blurb: 'Show i, ii, iii for front matter, then start numbering at any page.',
    intro:
      'Page labels are what PDF viewers show in the page navigator. This changes those numbers without touching the content on the page.',
    category: 'edit',
    icon: 'page-numbers',
    keywords: ['pdf page labels', 'roman numeral pdf pages', 'custom page numbering', 'private pdf tool'],
    steps: [
      { title: 'Add a PDF', body: 'Drop the document whose page navigator you want to fix.' },
      { title: 'Set the ranges', body: 'Choose how many front pages use roman numerals and where main numbering starts.' },
      { title: 'Download', body: 'The labelled copy is saved locally. Page content is unchanged.' },
    ],
    faqs: [
      { q: 'Is this the same as printed page numbers?', a: 'No. Page labels only change what a PDF viewer shows in its navigator. Use Page Numbers to print numbers on the page.' },
      { q: 'Can I add a prefix?', a: 'Yes, for example A- or Fig. before each number.' },
      { q: 'Is anything uploaded?', a: 'No. The label dictionary is written into a new PDF inside this tab.' },
    ],
    related: ['add-page-numbers-to-pdf', 'organize-pdf', 'add-header-footer-to-pdf'],
  },
  {
    slug: 'compare-pdfs',
    amount: 0,
    name: 'Compare PDFs',
    h1: 'Compare two PDFs line by line',
    metaTitle: 'Compare PDFs Online — Free Text Diff, No Upload',
    metaDescription:
      'Find what changed between two PDFs with a line-by-line text diff. Page markers keep results readable, and both files stay in your browser. Free and private.',
    blurb: 'See what changed between two PDFs, line by line — right in your browser.',
    intro:
      'Load an original and a revised PDF and get a plain-text diff with page markers. Additions are marked with +, removals with -, and both files stay on your device.',
    category: 'edit',
    icon: 'clean-pdf',
    keywords: [
      'compare pdf',
      'diff pdf',
      'compare two pdfs',
      'pdf text diff',
      'private pdf comparison',
    ],
    steps: [
      {
        title: 'Add two PDFs',
        body: 'Drop the original into the first slot and the revised file into the second. Each card can be edited or replaced before you run.',
      },
      {
        title: 'Compare the text layers',
        body: 'PDFNest extracts the selectable text from both files with page markers and builds a LCS-based line diff. Nothing is uploaded.',
      },
      {
        title: 'View or download the diff',
        body: 'Open comparison.txt in the result viewer to copy the text, or download it to keep a record of every added and removed line.',
      },
    ],
    faqs: [
      {
        q: 'Does this compare the pages visually?',
        a: 'No. It compares the PDF text layer line by line. Images, fonts, layout, and other visual changes are not detected. Use PDF to JPG to inspect pages side by side when appearance matters.',
      },
      {
        q: 'Why does my scan show no differences?',
        a: 'A scan has no text layer. Run OCR first with Make PDF searchable, then compare the searchable copies. PDFNest does not upload documents to an OCR service.',
      },
      {
        q: 'Are my PDFs uploaded for comparison?',
        a: 'No. Text extraction and the diff both run inside your browser tab. There is no upload endpoint and no account.',
      },
    ],
    related: ['pdf-to-text', 'make-pdf-searchable', 'pdf-to-word'],
  },
  {
    slug: 'extract-images-from-pdf',
    amount: 0,
    name: 'Extract images',
    h1: 'Extract images from a PDF',
    metaTitle: 'Extract Images from PDF Online — Free, Private ZIP',
    metaDescription:
      'Pull embedded photos and graphics out of a PDF as PNG or JPEG in your browser. Choose pages and download a ZIP. No upload, no account, free forever.',
    blurb: 'Pull the photos and graphics out of a PDF and download them as one tidy ZIP.',
    intro:
      'PDFNest reads the image objects inside your PDF and saves each one as a PNG or JPEG. It is a best-effort local extraction, with a page render whenever an image cannot be pulled out directly.',
    category: 'convert',
    icon: 'pdf-to-images',
    keywords: [
      'extract images from pdf',
      'pdf image extractor',
      'save images from pdf',
      'pdf to images zip',
      'private pdf image extraction',
    ],
    steps: [
      { title: 'Add one PDF', body: 'Drop in the document. It stays on your device the whole time.' },
      { title: 'Choose pages and format', body: 'Extract every page or a range such as 1-3, 7, then pick PNG for sharpness or JPEG for smaller files.' },
      { title: 'Download the ZIP', body: 'Images are read with pdf.js and zipped in your browser. Tiled or masked images may be split or skipped; pages without an extractable image are rendered instead.' },
    ],
    faqs: [
      { q: 'Will this get every image exactly as it was inserted?', a: 'Not always. This is a best-effort read of embedded image objects. Tiled, masked, and CMYK images can be reassembled into several files or skipped. When nothing can be extracted from a page, PDFNest renders that page as a PNG instead.' },
      { q: 'Should I choose PNG or JPEG?', a: 'PNG keeps transparency and is sharp for screenshots and logos. JPEG is much smaller for photos, but transparency is lost and a white background is used.' },
      { q: 'Are my files uploaded?', a: 'No. Extraction, canvas encoding, and zipping all run in this tab with pdf.js and JSZip. There is no upload endpoint and no queue.' },
    ],
    related: ['pdf-to-jpg', 'compress-pdf', 'add-image-to-pdf'],
  },
  {
    slug: 'pdf-to-csv',
    amount: 0,
    name: 'PDF to CSV',
    h1: 'Convert a PDF table to CSV',
    metaTitle: 'PDF to CSV Converter — Free Online, No Upload',
    metaDescription:
      'Turn a text-based PDF table into an RFC 4180 CSV file in your browser. Positioned text is grouped into rows and columns, with no upload or account.',
    blurb: 'Turn a text-based table into a clean CSV file, with real comma and quote escaping.',
    intro:
      'This is a text-first converter: it reads the selectable text layer, groups items into rows and columns, and writes RFC 4180 CSV. Scans need OCR first.',
    category: 'convert',
    icon: 'pdf-to-text',
    keywords: [
      'pdf to csv',
      'extract table from pdf',
      'pdf table to csv',
      'convert pdf to csv without upload',
      'private pdf csv converter',
    ],
    steps: [
      { title: 'Add a text-based PDF', body: 'Drop in a PDF with selectable text. A scan without a text layer will not produce rows.' },
      { title: 'Choose pages', body: 'Convert the whole document or a range such as 1-3, 7. Leave the field blank for everything.' },
      { title: 'Download the CSV', body: 'Rows are clustered from positioned text and serialized with RFC 4180 quoting. Scans should be made searchable first.' },
    ],
    faqs: [
      { q: 'Is this an Excel-grade table import?', a: 'No. It is text-first. It groups text by position into rows and columns, but merged cells, complex layouts, and graphics-only tables will not match the original. Use CSV to PDF for the reverse text-first conversion.' },
      { q: 'Why did I get one column per line?', a: 'The text layer had no reliable column gaps. The tool falls back to one value per line rather than guessing. Tables with clear spacing convert best.' },
      { q: 'What about scanned PDFs?', a: 'A scan has no text layer. Run Make PDF searchable first, then convert the searchable copy. Nothing is sent to a remote OCR service.' },
      { q: 'How are commas and quotes handled?', a: 'The CSV writer follows RFC 4180: fields with commas, quotes, or newlines are quoted and internal quotes are doubled.' },
    ],
    related: ['csv-to-pdf', 'make-pdf-searchable', 'pdf-to-text'],
  },
  {
    slug: 'add-image-to-pdf',
    amount: 0,
    name: 'Add image to PDF',
    h1: 'Add an image or logo to a PDF',
    metaTitle: 'Add Image to PDF Online — Free & Private Stamp',
    metaDescription:
      'Stamp a PNG, JPG, or WebP onto PDF pages in your browser. Pick pages, corner or x/y placement, size, and opacity. No upload, no account.',
    blurb: 'Stamp a logo, photo, or handwritten mark onto selected pages — locally.',
    intro:
      'Upload an image, choose the pages and position, and PDFNest draws it into a new copy of the PDF. It is a visual stamp, not a certified signature.',
    category: 'edit',
    icon: 'watermark',
    keywords: [
      'add image to pdf',
      'stamp image on pdf',
      'insert logo into pdf',
      'add picture to pdf without upload',
      'private pdf image stamp',
    ],
    steps: [
      { title: 'Add a PDF and an image', body: 'Drop in the document and a PNG, JPG, or WebP image. WebP is converted to JPEG locally.' },
      { title: 'Set pages and position', body: 'Type pages or ranges, choose a corner preset or custom x/y coordinates, and adjust width and opacity.' },
      { title: 'Download the stamped copy', body: 'The image is embedded into a new PDF on your device. Your original file is never modified.' },
    ],
    faqs: [
      { q: 'Is this a certified e-signature?', a: 'No. This is a visual stamp with no identity check, certificate, or audit trail. It does not prove who placed the image. Use a dedicated e-signature service when legal proof is required.' },
      { q: 'Which image formats work?', a: 'PNG, JPEG, and WebP. WebP is drawn to a canvas and embedded as high-quality JPEG because pdf-lib does not support WebP. HEIC files need to be exported as JPG first.' },
      { q: 'How do x and y work?', a: 'They are PDF points measured from the bottom-left corner of the page, which is how PDF coordinates work. Corner presets are usually easier.' },
      { q: 'Can I stamp every page?', a: 'Yes. Leave the page field blank to stamp all pages, or use ranges like 1-3, 5 for only some of them.' },
    ],
    related: ['watermark-pdf', 'sign-pdf', 'extract-images-from-pdf'],
  },
  {
    slug: 'csv-to-pdf',
    amount: 0,
    name: 'CSV to PDF',
    h1: 'Convert a CSV file to a PDF table',
    metaTitle: 'CSV to PDF Converter — Free Online, No Upload',
    metaDescription:
      'Turn comma-separated values into a paginated PDF table in your browser. Pick A4 or Letter, margins, and text size. No upload, no account.',
    blurb: 'Make a printable, paginated PDF table from a CSV file — without a spreadsheet app.',
    intro:
      'This is a text-first CSV to PDF converter. It parses RFC 4180 values and draws a readable table with a standard PDF font on your device.',
    category: 'convert',
    icon: 'docx-to-pdf',
    keywords: [
      'csv to pdf',
      'convert csv to pdf',
      'csv table to pdf',
      'csv to pdf without upload',
      'private csv converter',
    ],
    steps: [
      { title: 'Drop in a CSV file', body: 'Choose a .csv file with comma-separated values. Quoted commas and line breaks are supported.' },
      { title: 'Set the page', body: 'Pick A4 or Letter, a margin, a text size, and whether the first row is a repeating header.' },
      { title: 'Download the PDF', body: 'The table is paginated locally with ellipsis truncation for long cells. Nothing is uploaded.' },
    ],
    faqs: [
      { q: 'Will formulas or spreadsheet styles survive?', a: 'No. This is text-first, not Excel. Values are drawn as plain text with a standard font; formulas, colors, charts, and merged cells are not interpreted. Keep the CSV as your source of truth.' },
      { q: 'What happens to long cells?', a: 'They are cut short with "..." so the table fits the page. Increase the page size or reduce the text size if you need more characters per row.' },
      { q: 'Are quoted commas and newlines handled?', a: 'Yes. The parser follows RFC 4180: doubled quotes are unescaped and quoted newlines stay inside their cell.' },
      { q: 'Is my CSV uploaded?', a: 'No. Parsing and PDF drawing run inside your browser tab, with no upload endpoint or account.' },
    ],
    related: ['pdf-to-csv', 'docx-to-pdf', 'pdf-to-word'],
  },

  {
    amount: 0,
    slug: 'repair-pdf',
    name: 'Repair PDF',
    h1: 'Repair a damaged PDF',
    metaTitle: 'Repair a damaged PDF in your browser',
    metaDescription:
      'Rebuild a PDF with a broken cross-reference table or minor structural damage. Tolerant local repair, no uploads, free to try.',
    blurb: 'Rebuild a PDF that will not open because of a broken index or minor damage.',
    intro:
      'PDFNest reads the file with a tolerant parser and writes a fresh copy. It can fix broken cross-reference tables and small structural problems; it cannot recover pages that are missing.',
    category: 'optimize',
    icon: 'repair',
    keywords: ['repair pdf', 'fix damaged pdf', 'pdf wont open', 'repair pdf without upload'],
    steps: [
      {
        title: 'Load the damaged file',
        body: 'Drop in the PDF. PDFNest checks the header and tries a tolerant read instead of refusing immediately.',
      },
      {
        title: 'Rebuild the structure',
        body: 'The readable objects are re-saved with a clean cross-reference table and consistent metadata.',
      },
      {
        title: 'Check the result',
        body: 'Download the repaired copy and open it in a standard reader. If pages are still missing, the content was not present in the original.',
      },
    ],
    faqs: [
      {
        q: 'What kind of damage can this fix?',
        a: 'Broken cross-reference tables, stray bytes, and minor object errors. It cannot recover content that was never saved, was cut off, or lives in a damaged embedded file.',
      },
      {
        q: 'My PDF is password-protected. Can I repair it?',
        a: 'Unlock it first. PDFNest needs the password to read the file, and repair does not bypass encryption.',
      },
      {
        q: 'Will repair change the pages?',
        a: 'No. It re-saves readable objects. Text, images, and page sizes are preserved as far as the parser can read them.',
      },
    ],
    related: ['unlock-pdf', 'flatten-pdf', 'compress-pdf'],
  },
  {
    amount: 0,
    slug: 'flatten-pdf',
    name: 'Flatten PDF',
    h1: 'Flatten a PDF',
    metaTitle: 'Flatten PDF forms and layers privately',
    metaDescription:
      'Turn form fields, annotations, and layers into one fixed page image. Choose the resolution and download. No uploads, free.',
    blurb: 'Turn forms, annotations, and layers into one fixed, uneditable page.',
    intro:
      'Flattening renders each page and rebuilds the PDF, so form fields and annotations become part of the page. Text stops being selectable; that is the trade-off.',
    category: 'optimize',
    icon: 'flatten',
    keywords: ['flatten pdf', 'flatten pdf forms', 'make pdf uneditable', 'flatten pdf without upload'],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in a document with form fields, comments, or layers that you want to fix in place.',
      },
      {
        title: 'Choose the quality',
        body: '150 DPI is a good balance for screens and office printing. Use 220 DPI for small text or archival copies.',
      },
      {
        title: 'Download the flat copy',
        body: 'Each page is rendered and rebuilt as a single image. Fields and annotations can no longer be edited.',
      },
    ],
    faqs: [
      {
        q: 'Does flattening remove form fields?',
        a: 'Yes. Fields and annotations are rendered into the page image, so they can no longer be edited or submitted. Fill the form before flattening.',
      },
      {
        q: 'Will the text still be searchable?',
        a: 'No. Flattening rasterizes the page. If you need a text layer back, run OCR PDF on the flattened file. Compress PDF is a better choice when you only need a smaller file.',
      },
      {
        q: 'What resolution should I choose?',
        a: '150 DPI suits most office documents. 220 DPI is sharper for small print but produces larger files and uses more memory.',
      },
    ],
    related: ['compress-pdf', 'protect-pdf', 'pdf-to-jpg'],
  },
  {
    amount: 0,
    slug: 'pdf-to-pdfa',
    name: 'PDF to PDF/A',
    h1: 'Convert a PDF to PDF/A',
    metaTitle: 'Convert PDF to PDF/A for archiving',
    metaDescription:
      'Prepare a PDF for long-term archiving with PDF/A-2B or PDF/A-3B conversion. Runs in your browser, no uploads. Free to try.',
    blurb: 'Prepare a PDF for long-term archiving with a PDF/A profile.',
    intro:
      'PDF/A restricts features that make long-term display unreliable. PDFNest converts the file locally and writes archival metadata. Check the result with your organisation’s validator before relying on it.',
    category: 'optimize',
    icon: 'pdf-to-pdfa',
    keywords: ['pdf to pdfa', 'pdf a conversion', 'archive pdf', 'pdfa 2b', 'pdfa 3b'],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in the document you want to archive. PDFNest reads it locally with the PDF/A converter.',
      },
      {
        title: 'Choose a profile',
        body: 'PDF/A-2B is the safer default for ordinary documents. PDF/A-3B can embed arbitrary files when your archive requires it.',
      },
      {
        title: 'Download and validate',
        body: 'Save the converted file and run it through your organisation’s PDF/A validator before it becomes the record copy.',
      },
    ],
    faqs: [
      {
        q: 'Is the result guaranteed to be PDF/A compliant?',
        a: 'No tool can promise that for every file. PDFNest applies the profile and archival metadata, but complex transparency, unusual fonts, or non-standard colour spaces may still fail a strict validator.',
      },
      {
        q: 'What is the difference between 2B and 3B?',
        a: 'Both allow basic interactive features. 3B can embed arbitrary files, which some archiving workflows require. 2B is the safer default for ordinary documents.',
      },
      {
        q: 'Will the document look different?',
        a: 'The visible content should stay the same. Some colour and transparency handling may be adjusted to meet the profile, so compare a few pages before you archive the result.',
      },
    ],
    related: ['compress-pdf', 'flatten-pdf', 'protect-pdf'],
  },
  {
    amount: 0,
    slug: 'redact-pdf',
    name: 'Redact PDF',
    h1: 'Redact a PDF',
    metaTitle: 'Redact PDF content permanently',
    metaDescription:
      'Draw boxes over sensitive text and remove it from the file. Pages are rasterized so the hidden content is gone. Local, private, free.',
    blurb: 'Draw boxes over sensitive text and remove it from the file for good.',
    intro:
      'Mark each area to remove, then PDFNest rasterizes the page without that content. The output has no hidden text under the black boxes, which is the difference between redaction and a marker pen.',
    category: 'secure',
    icon: 'redact',
    keywords: ['redact pdf', 'black out pdf text', 'remove sensitive pdf content', 'redact pdf without upload'],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in the document and open the page that needs redaction.',
      },
      {
        title: 'Draw the boxes',
        body: 'Drag over names, numbers, or any sensitive area. Add boxes on as many pages as needed.',
      },
      {
        title: 'Download the redacted copy',
        body: 'PDFNest renders the pages and removes the marked content from the output. Check every page before sharing.',
      },
    ],
    faqs: [
      {
        q: 'Is the content really removed?',
        a: 'Yes. The marked page is rasterized without the content under the boxes, so there is no hidden text layer to recover. This is different from drawing a black rectangle on top.',
      },
      {
        q: 'Can I redact a scanned PDF?',
        a: 'Yes. The boxes work on the visible page. If you need searchable text afterwards, run OCR PDF on the redacted file.',
      },
      {
        q: 'Should I check the result?',
        a: 'Always. Open the downloaded file and search for the removed text. Redaction is irreversible, so keep the original in a safe place.',
      },
    ],
    related: ['crop-pdf', 'protect-pdf', 'flatten-pdf'],
  },
  {
    amount: 0,
    slug: 'annotate-pdf',
    name: 'Annotate PDF',
    h1: 'Annotate a PDF',
    metaTitle: 'Add notes and highlights to a PDF',
    metaDescription:
      'Add text notes, highlights, and simple shapes to a PDF page. Choose colours, place them precisely, and download. No uploads, free.',
    blurb: 'Add notes, highlights, and simple marks without a full PDF editor.',
    intro:
      'Place a text note, highlight a passage, or draw a rectangle on the page. Annotations are drawn into the PDF so they appear in any reader.',
    category: 'edit',
    icon: 'annotate',
    keywords: ['annotate pdf', 'add notes to pdf', 'highlight pdf', 'annotate pdf without upload'],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in the document and choose the page you want to mark.',
      },
      {
        title: 'Add your annotations',
        body: 'Type a note, drag a highlight, or draw a box. Pick a colour and adjust the size.',
      },
      {
        title: 'Download the marked copy',
        body: 'The marks are drawn into the page and saved to a new PDF.',
      },
    ],
    faqs: [
      {
        q: 'Are the annotations editable afterwards?',
        a: 'No. They are drawn into the page content, not added as PDF comment objects. Keep the original if you may need to change them.',
      },
      {
        q: 'Can I annotate every page?',
        a: 'Yes. Move through the pages and add marks where needed before downloading.',
      },
      {
        q: 'Will the annotations appear in other readers?',
        a: 'Yes. They are part of the page, so any PDF reader shows them.',
      },
    ],
    related: ['sign-pdf', 'fill-pdf-forms', 'redact-pdf'],
  },
  {
    amount: 0,
    slug: 'protect-pdf',
    name: 'Protect PDF',
    h1: 'Protect a PDF with a password',
    metaTitle: 'Password-protect a PDF privately',
    metaDescription:
      'Add AES-256 password protection and choose what recipients can print, copy, or change. Runs in your browser. No uploads, free.',
    blurb: 'Lock a PDF with a password and decide what recipients may do with it.',
    intro:
      'Set an open password, choose whether printing and copying are allowed, and download an encrypted copy. The password never leaves your device.',
    category: 'secure',
    icon: 'protect',
    keywords: ['protect pdf', 'password protect pdf', 'encrypt pdf', 'lock pdf without upload'],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in the document you want to protect.',
      },
      {
        title: 'Set the password and permissions',
        body: 'Choose a strong open password and decide whether recipients can print, copy, edit, or annotate.',
      },
      {
        title: 'Download the encrypted copy',
        body: 'PDFNest writes an AES-256 encrypted PDF. Store the password safely; it cannot be recovered.',
      },
    ],
    faqs: [
      {
        q: 'What happens if I lose the password?',
        a: 'There is no recovery. PDFNest does not store passwords, so keep a copy in a password manager before you share the file.',
      },
      {
        q: 'Can recipients still screenshot the page?',
        a: 'Yes. PDF permissions discourage copying and printing, but they cannot stop a screenshot or a camera. Use redaction for content that must not be seen.',
      },
      {
        q: 'Is the encryption done on a server?',
        a: 'No. The file is encrypted in this tab with @cantoo/pdf-lib. Nothing is uploaded.',
      },
    ],
    related: ['unlock-pdf', 'redact-pdf', 'sign-pdf'],
  },
  {
    amount: 0,
    slug: 'unlock-pdf',
    name: 'Unlock PDF',
    h1: 'Unlock a PDF',
    metaTitle: 'Remove a PDF password you know',
    metaDescription:
      'Remove password protection from a PDF you own, in your browser. Enter the password once and download an unlocked copy. No uploads.',
    blurb: 'Remove password protection from a PDF when you know the password.',
    intro:
      'Enter the current password and PDFNest saves a clean, unencrypted copy. Use it only on documents you have permission to modify.',
    category: 'secure',
    icon: 'unlock',
    keywords: ['unlock pdf', 'remove pdf password', 'decrypt pdf', 'unlock pdf without upload'],
    steps: [
      {
        title: 'Load the protected PDF',
        body: 'Drop in the file. PDFNest asks for the password it needs to read it.',
      },
      {
        title: 'Enter the password',
        body: 'Type the current open password. A wrong password produces a clear message and does not use a task.',
      },
      {
        title: 'Download the unlocked copy',
        body: 'PDFNest saves the readable document without encryption. Anyone with the new file can open it.',
      },
    ],
    faqs: [
      {
        q: 'Can PDFNest crack a password I do not know?',
        a: 'No. It only removes protection when you can already open the file. There is no brute force.',
      },
      {
        q: 'Is it legal to remove a password?',
        a: 'Only when you own the document or have permission. Do not use this tool to bypass someone else’s access controls.',
      },
      {
        q: 'Does unlocking change the content?',
        a: 'No. It re-saves the readable pages without encryption. Forms and annotations are preserved as far as the library supports them.',
      },
    ],
    related: ['protect-pdf', 'repair-pdf', 'fill-pdf-forms'],
  },
  {
    amount: 0,
    slug: 'pdf-to-excel',
    name: 'PDF to Excel',
    h1: 'Convert a PDF to Excel',
    metaTitle: 'PDF to Excel without uploading',
    metaDescription:
      'Turn PDF text into an .xlsx workbook, one sheet per page. Rows and columns are inferred from position. Local and private.',
    blurb: 'Turn PDF text into a spreadsheet you can sort, filter, and edit.',
    intro:
      'PDFNest extracts lines and writes them into an .xlsx workbook, with one sheet per page by default. Table columns are inferred from spacing, so simple tables work best.',
    category: 'convert',
    icon: 'pdf-to-excel',
    keywords: ['pdf to excel', 'pdf to xlsx', 'convert pdf table to spreadsheet', 'pdf to excel without upload'],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in a text-based PDF with a table or a simple list.',
      },
      {
        title: 'Choose the sheet layout',
        body: 'Keep one sheet per page, or stack every page into a single sheet with page markers.',
      },
      {
        title: 'Download the .xlsx',
        body: 'Open the workbook in Excel, Google Sheets, or LibreOffice and adjust the columns that need it.',
      },
    ],
    faqs: [
      {
        q: 'Will complex tables convert perfectly?',
        a: 'No. The converter infers columns from text position. Merged cells, multi-line cells, and scanned tables may not line up.',
      },
      {
        q: 'Can I get one sheet instead of many?',
        a: 'Yes. Turn off “One sheet per page” and the pages are stacked in a single sheet with page markers.',
      },
      {
        q: 'Does it support formulas?',
        a: 'No. The output contains values, not formulas. Add formulas in Excel after conversion.',
      },
    ],
    related: ['pdf-to-word', 'pdf-to-text', 'excel-to-pdf'],
  },
  {
    amount: 0,
    slug: 'pdf-to-powerpoint',
    name: 'PDF to PowerPoint',
    h1: 'Convert a PDF to PowerPoint',
    metaTitle: 'PDF to PowerPoint without uploading',
    metaDescription:
      'Turn each PDF page into a 16:9 slide image in a .pptx deck. Choose the resolution and download. Runs locally, free.',
    blurb: 'Turn each PDF page into a slide you can present or rearrange.',
    intro:
      'PDFNest renders every page as a high-resolution image and places it on a 16:9 slide. The text is not editable, but the deck is reliable and looks exactly like the PDF.',
    category: 'convert',
    icon: 'pdf-to-powerpoint',
    keywords: ['pdf to powerpoint', 'pdf to pptx', 'convert pdf to slides', 'pdf to powerpoint without upload'],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in the document you want to present. Every page becomes one slide.',
      },
      {
        title: 'Choose the resolution',
        body: '150 DPI is sharp for most projectors. Use 200 DPI for print or large screens; the file will be larger.',
      },
      {
        title: 'Download the .pptx',
        body: 'Each slide is an image of the PDF page, sized for a 16:9 deck. Rearrange or present it in PowerPoint.',
      },
    ],
    faqs: [
      {
        q: 'Can I edit the text in PowerPoint?',
        a: 'No. Each slide is an image of the PDF page. Use PDF to Word if you need editable text.',
      },
      {
        q: 'Why 16:9?',
        a: 'It is the standard widescreen slide size. Portrait pages are centered with space on the sides.',
      },
      {
        q: 'What resolution should I choose?',
        a: '150 DPI is sharp for most projectors. Use 200 DPI for print or large screens; the file will be larger.',
      },
    ],
    related: ['pdf-to-jpg', 'powerpoint-to-pdf', 'pdf-to-word'],
  },
  {
    amount: 0,
    slug: 'excel-to-pdf',
    name: 'Excel to PDF',
    h1: 'Convert Excel to PDF',
    metaTitle: 'Excel to PDF without uploading',
    metaDescription:
      'Turn an .xlsx workbook into a PDF with readable tables, repeated headers, and landscape pages when needed. Local, private, free.',
    blurb: 'Turn a spreadsheet into a PDF that prints cleanly, without uploads.',
    intro:
      'PDFNest reads the workbook, lays out each sheet as a table, and picks landscape when the sheet is wide. Formulas are shown as their stored values; charts and pivot tables are not rendered.',
    category: 'convert',
    icon: 'excel-to-pdf',
    keywords: ['excel to pdf', 'xlsx to pdf', 'convert spreadsheet to pdf', 'excel to pdf without upload'],
    steps: [
      {
        title: 'Load the workbook',
        body: 'Drop in an .xlsx file. Each sheet is read locally, including values and simple formatting.',
      },
      {
        title: 'Choose the page setup',
        body: 'Pick A4 or Letter, automatic or landscape orientation, and whether to draw grid lines.',
      },
      {
        title: 'Download the PDF',
        body: 'Each sheet becomes a table with repeated headers. Wide sheets are scaled or split across pages.',
      },
    ],
    faqs: [
      {
        q: 'Are formulas calculated?',
        a: 'No. PDFNest reads the values stored in the workbook by Excel. If a formula has not been calculated and saved, the cell may be empty.',
      },
      {
        q: 'Will charts and images appear?',
        a: 'No. Charts, images, shapes, and pivot tables are not rendered. The table data is.',
      },
      {
        q: 'Why did my sheet split across pages?',
        a: 'Wide sheets are scaled down and, when necessary, split into column groups with the first column repeated. Choose landscape or a smaller range in Excel for a cleaner result.',
      },
    ],
    related: ['pdf-to-excel', 'docx-to-pdf', 'powerpoint-to-pdf'],
  },
  {
    amount: 0,
    slug: 'powerpoint-to-pdf',
    name: 'PowerPoint to PDF',
    h1: 'Convert PowerPoint to PDF',
    metaTitle: 'PowerPoint to PDF without uploading',
    metaDescription:
      'Turn a .pptx deck into a PDF with slide-sized pages, text boxes, and images. Runs in your browser. No uploads, free.',
    blurb: 'Turn a slide deck into a PDF that opens anywhere.',
    intro:
      'PDFNest reads the .pptx, lays out text boxes and images on slide-sized pages, and writes a PDF. Charts, SmartArt, animations, and exact theme effects are simplified.',
    category: 'convert',
    icon: 'powerpoint-to-pdf',
    keywords: ['powerpoint to pdf', 'pptx to pdf', 'convert slides to pdf', 'powerpoint to pdf without upload'],
    steps: [
      {
        title: 'Load the deck',
        body: 'Drop in a .pptx file. Each slide is read locally; the old binary .ppt format is not supported.',
      },
      {
        title: 'Lay out the slides',
        body: 'Text boxes, images, and backgrounds are placed on slide-sized pages. Complex effects are simplified.',
      },
      {
        title: 'Download the PDF',
        body: 'The deck becomes a PDF that opens in any reader. Check charts and unusual fonts before sharing.',
      },
    ],
    faqs: [
      {
        q: 'Will the slides look exactly the same?',
        a: 'Text boxes, images, and backgrounds are laid out. Charts, SmartArt, animations, and some theme effects are not rendered, so complex decks may look simpler.',
      },
      {
        q: 'Does it support .ppt files?',
        a: 'No. Save the deck as .pptx first. The old binary format is not supported.',
      },
      {
        q: 'Are speaker notes included?',
        a: 'No. The PDF contains the slide content, not the notes.',
      },
    ],
    related: ['pdf-to-powerpoint', 'docx-to-pdf', 'excel-to-pdf'],
  },
  {
    amount: 0,
    slug: 'html-to-pdf',
    name: 'HTML to PDF',
    h1: 'Convert HTML to PDF',
    metaTitle: 'HTML to PDF without uploading',
    metaDescription:
      'Turn HTML into a PDF with headings, paragraphs, lists, tables, and images. Paste markup or load a file. Local, private, free.',
    blurb: 'Turn HTML into a clean PDF without sending the page to a server.',
    intro:
      'Paste HTML or load a local .html file. PDFNest lays out the readable content with Noto Sans and writes a PDF. CSS is simplified, JavaScript is not run, and remote images may be omitted.',
    category: 'convert',
    icon: 'html-to-pdf',
    keywords: ['html to pdf', 'convert html to pdf', 'html file to pdf', 'html to pdf without upload'],
    steps: [
      {
        title: 'Add your HTML',
        body: 'Paste markup into the editor, or load a local .html file. Scripts are ignored.',
      },
      {
        title: 'Choose the page setup',
        body: 'Pick A4 or Letter, a margin, and an optional document title.',
      },
      {
        title: 'Download the PDF',
        body: 'The readable content is laid out and paginated locally. Nothing is sent to a rendering service.',
      },
    ],
    faqs: [
      {
        q: 'Can I convert a URL?',
        a: 'Not yet. PDFNest does not fetch pages from the web, because that would send the request to a third party and often fails on modern sites. Save the page as HTML and load the file instead.',
      },
      {
        q: 'Will the CSS look the same?',
        a: 'Basic typography, spacing, lists, tables, and colours are supported. Complex layouts, flexbox, grid, web fonts, and animations are simplified.',
      },
      {
        q: 'Are remote images included?',
        a: 'Data-URL images are embedded. Remote images are omitted by default, so the result may show a placeholder.',
      },
    ],
    related: ['markdown-to-pdf', 'docx-to-pdf', 'text-to-pdf'],
  },
  {
    amount: 0,
    slug: 'text-to-pdf',
    name: 'Text to PDF',
    h1: 'Convert text to PDF',
    metaTitle: 'Text to PDF without uploading',
    metaDescription:
      'Turn plain text into a clean, paginated PDF with a readable font and sensible margins. Paste text or load a .txt file. Free.',
    blurb: 'Turn plain text into a tidy, paginated PDF in a readable font.',
    intro:
      'Paste text or load a .txt file. PDFNest wraps the lines, preserves blank lines, and paginates with Noto Sans. No formatting is invented.',
    category: 'convert',
    icon: 'text-to-pdf',
    keywords: ['text to pdf', 'txt to pdf', 'convert text file to pdf', 'text to pdf without upload'],
    steps: [
      {
        title: 'Add your text',
        body: 'Paste plain text into the editor, or load a .txt file from your device.',
      },
      {
        title: 'Choose the type size',
        body: 'Pick 9, 11, or 13 pt and A4 or Letter. Margins stay at a comfortable 56 pt.',
      },
      {
        title: 'Download the PDF',
        body: 'Long lines wrap automatically and blank lines are preserved. The file is written locally.',
      },
    ],
    faqs: [
      {
        q: 'Is Unicode supported?',
        a: 'Yes. Noto Sans covers Latin, Greek, and Cyrillic. Emoji and some rare scripts may fall back to a placeholder.',
      },
      {
        q: 'Can I change the font size?',
        a: 'Yes. Pick 9, 11, or 13 pt and A4 or Letter. Margins are fixed at a comfortable 56 pt.',
      },
      {
        q: 'Will my line breaks be preserved?',
        a: 'Yes. Manual line breaks and blank lines are kept; long lines wrap automatically.',
      },
    ],
    related: ['markdown-to-pdf', 'html-to-pdf', 'docx-to-pdf'],
  },
  {
    amount: 0,
    slug: 'markdown-to-pdf',
    name: 'Markdown to PDF',
    h1: 'Convert Markdown to PDF',
    metaTitle: 'Markdown to PDF without uploading',
    metaDescription:
      'Turn Markdown into a clean PDF with headings, lists, tables, code blocks, and quotes. Paste or load a .md file. Local, private, free.',
    blurb: 'Turn Markdown into a clean PDF for sharing, printing, or review.',
    intro:
      'PDFNest renders GitHub-flavoured Markdown with marked, then lays it out with the HTML engine. Headings, lists, tables, code blocks, and quotes are supported.',
    category: 'convert',
    icon: 'markdown-to-pdf',
    keywords: ['markdown to pdf', 'md to pdf', 'convert markdown to pdf', 'markdown pdf without upload'],
    steps: [
      {
        title: 'Add your Markdown',
        body: 'Paste Markdown into the editor, or load a .md file from your device.',
      },
      {
        title: 'Render the document',
        body: 'Marked converts headings, lists, tables, code blocks, and quotes to HTML, then the layout engine paginates it.',
      },
      {
        title: 'Download the PDF',
        body: 'The result is a clean single-column document. Check complex tables and code blocks before sharing.',
      },
    ],
    faqs: [
      {
        q: 'Which Markdown features are supported?',
        a: 'Headings, paragraphs, bold, italic, links, lists, blockquotes, tables, inline code, fenced code blocks, and horizontal rules. Raw HTML is parsed as basic markup; scripts and styles are ignored.',
      },
      {
        q: 'Are remote images included?',
        a: 'Data-URL images work. Remote images are omitted by default, so the PDF may show a placeholder.',
      },
      {
        q: 'Can I use the result for a report?',
        a: 'Yes, for clean single-column documents. Complex CSS, page headers, and a table of contents are not generated.',
      },
    ],
    related: ['html-to-pdf', 'pdf-to-text', 'text-to-pdf'],
  },
  {
    amount: 0,
    slug: 'scan-to-pdf',
    name: 'Scan to PDF',
    h1: 'Scan a document to PDF',
    metaTitle: 'Scan documents to PDF in your browser',
    metaDescription:
      'Use your camera or photos to create a PDF. Adjust the crop and contrast, reorder pages, and download. Camera starts only when you ask. Free.',
    blurb: 'Turn phone photos or camera captures into a tidy, readable PDF.',
    intro:
      'Start the camera or add photos, crop the page, improve the contrast, and arrange the order. Everything is processed on your device; the camera is only active while you are capturing.',
    category: 'convert',
    icon: 'scan-to-pdf',
    keywords: ['scan to pdf', 'camera to pdf', 'phone scanner pdf', 'scan document without upload'],
    steps: [
      {
        title: 'Capture or add photos',
        body: 'Start the camera and take a picture, or add JPG and PNG files from your device.',
      },
      {
        title: 'Clean up the pages',
        body: 'Crop the page, straighten the orientation, and apply a light contrast boost. Reorder the pages if needed.',
      },
      {
        title: 'Download the PDF',
        body: 'PDFNest builds one PDF with consistent pages. The images never leave your device.',
      },
    ],
    faqs: [
      {
        q: 'Is the camera always on?',
        a: 'No. It starts only when you press Start camera and stops when you close the scanner or leave the page. PDFNest never records audio or video.',
      },
      {
        q: 'Can I use existing photos?',
        a: 'Yes. Add JPG or PNG images from your device, crop them, and arrange the order before building the PDF.',
      },
      {
        q: 'Does it remove shadows and perspective?',
        a: 'PDFNest applies a light contrast and background cleanup. It does not do full perspective correction, so hold the phone parallel to the page for the best result.',
      },
    ],
    related: ['jpg-to-pdf', 'make-pdf-searchable', 'compress-pdf'],
  },
];

/** Order used on the home page and the top of the tools directory. */
export const POPULAR_SLUGS = [
  'merge-pdf',
  'compress-pdf',
  'split-pdf',
  'pdf-to-word',
  'pdf-to-text',
  'jpg-to-pdf',
  'pdf-to-jpg',
  'organize-pdf',
] as const;

export const NEW_TOOL_SLUGS = new Set<string>([
  'repair-pdf',
  'flatten-pdf',
  'pdf-to-pdfa',
  'redact-pdf',
  'annotate-pdf',
  'protect-pdf',
  'unlock-pdf',
  'pdf-to-excel',
  'pdf-to-powerpoint',
  'excel-to-pdf',
  'powerpoint-to-pdf',
  'html-to-pdf',
  'text-to-pdf',
  'markdown-to-pdf',
  'scan-to-pdf',
  'docx-to-pdf',
  'n-up-pdf',
  'resize-pdf',
  'edit-pdf-metadata',
  'reverse-pdf-pages',
  'remove-blank-pages',
  'interleave-pdf-pages',
  'fill-pdf-forms',
  'make-pdf-searchable',
  'grayscale-pdf',
  'add-page-labels',
  'compare-pdfs',
  'extract-images-from-pdf',
  'pdf-to-csv',
  'add-image-to-pdf',
  'csv-to-pdf',
]);

export const TOOL_ALIASES: Record<string, string> = {
  'merge-pdf': 'Combine PDF files',
  'split-pdf': 'Break a PDF apart',
  'compress-pdf': 'Make a PDF smaller',
  'extract-pdf-pages': 'Pull out selected pages',
  'delete-pdf-pages': 'Remove pages',
  'clean-pdf': 'Strip hidden data',
  'n-up-pdf': 'Pages per sheet',
  'resize-pdf': 'Change page size',
  'pdf-to-text': 'Extract text',
  'pdf-to-word': 'PDF to Word',
  'docx-to-pdf': 'Word to PDF',
  'jpg-to-pdf': 'Images to PDF',
  'pdf-to-jpg': 'PDF to images',
  'fill-pdf-forms': 'Complete a form',
  'make-pdf-searchable': 'OCR a scan',
  'grayscale-pdf': 'Black and white PDF',
  'add-page-labels': 'Roman numeral pages',
  'compare-pdfs': 'Find text changes',
  'extract-images-from-pdf': 'Pull out embedded images',
  'pdf-to-csv': 'Extract tables as CSV',
  'add-image-to-pdf': 'Stamp a photo or logo',
  'csv-to-pdf': 'Print a CSV as PDF',
  'repair-pdf': 'Rebuild a damaged file',
  'flatten-pdf': 'Make a PDF uneditable',
  'pdf-to-pdfa': 'Archive-ready PDF',
  'redact-pdf': 'Black out sensitive text',
  'annotate-pdf': 'Add notes and marks',
  'protect-pdf': 'Lock with a password',
  'unlock-pdf': 'Remove a known password',
  'pdf-to-excel': 'PDF to spreadsheet',
  'pdf-to-powerpoint': 'PDF to slides',
  'excel-to-pdf': 'Spreadsheet to PDF',
  'powerpoint-to-pdf': 'Slides to PDF',
  'html-to-pdf': 'Web page to PDF',
  'text-to-pdf': 'Plain text to PDF',
  'markdown-to-pdf': 'Markdown to PDF',
  'scan-to-pdf': 'Camera to PDF',
};

export const TOOL_MAP: Record<string, Tool> = Object.fromEntries(TOOLS.map((tool) => [tool.slug, tool]));

export const POPULAR_TOOLS: Tool[] = POPULAR_SLUGS.map((slug) => TOOL_MAP[slug]).filter(
  (tool): tool is Tool => Boolean(tool),
);

export function getTool(slug: string): Tool | undefined {
  return TOOL_MAP[slug];
}

export function getRelatedTools(tool: Tool): Tool[] {
  return tool.related.map((slug) => TOOL_MAP[slug]).filter((related): related is Tool => Boolean(related));
}

export const TOOLS_BY_CATEGORY = (Object.keys(TOOL_CATEGORIES) as ToolCategory[]).map((category) => ({
  category,
  ...TOOL_CATEGORIES[category],
  tools: TOOLS.filter((tool) => tool.category === category),
}));
