export type ToolCategory = 'organize' | 'edit' | 'convert' | 'optimize';

export type ToolIconName =
  | 'merge'
  | 'split'
  | 'organize'
  | 'rotate'
  | 'crop'
  | 'extract-pages'
  | 'delete-pages'
  | 'repair'
  | 'compare'
  | 'page-numbers'
  | 'watermark'
  | 'sign'
  | 'fill-forms'
  | 'redact'
  | 'annotate'
  | 'protect'
  | 'unlock'
  | 'ocr-pdf'
  | 'compress'
  | 'flatten'
  | 'pdf-to-pdfa'
  | 'images-to-pdf'
  | 'pdf-to-images'
  | 'pdf-to-text'
  | 'pdf-to-word'
  | 'pdf-to-excel'
  | 'pdf-to-powerpoint'
  | 'pdf-to-markdown'
  | 'word-to-pdf'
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
  keywords: string[];
  steps: Array<{ title: string; body: string }>;
  faqs: Faq[];
  related: string[];
};

export const TOOL_CATEGORIES: Record<ToolCategory, { label: string; description: string }> = {
  organize: {
    label: 'Organize',
    description: 'Combine, split, reorder, crop, repair, and compare pages.',
  },
  edit: {
    label: 'Edit',
    description: 'Number, sign, fill, redact, protect, and annotate.',
  },
  convert: {
    label: 'Convert',
    description: 'Move between PDF, images, Office files, and the web.',
  },
  optimize: {
    label: 'Optimize',
    description: 'Compress, flatten, and prepare archival files.',
  },
};

export const TOOLS: Tool[] = [
  {
    slug: 'merge',
    name: 'Merge PDF',
    h1: 'Merge PDF files',
    metaTitle: 'Merge PDF files without uploading them',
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
        body: 'Sheaf copies every page, in order, into a single new PDF. Nothing is re-rendered, so page quality stays intact.',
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
    related: ['split', 'organize', 'compress'],
  },
  {
    slug: 'split',
    name: 'Split PDF',
    h1: 'Split a PDF into separate files',
    metaTitle: 'Split PDF files privately in your browser',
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
        body: 'Sheaf copies the selected pages into new PDFs. Original page quality and page size are preserved.',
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
        a: 'Not yet. Remove the password with the software that created it, then run the unlocked file through Sheaf.',
      },
    ],
    related: ['merge', 'organize', 'pdf-to-images'],
  },
  {
    slug: 'organize',
    name: 'Organize PDF',
    h1: 'Reorder, rotate, and delete pages',
    metaTitle: 'Organize PDF pages: reorder, rotate, delete',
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
        body: 'Sheaf writes the new page order and rotation into a new PDF. Your original file is untouched.',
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
        q: 'Why are there no page previews?',
        a: 'Sheaf deliberately avoids rendering every page. It keeps the tool fast on large documents and avoids loading a full preview engine for a simple reorder. Page numbers and rotation are shown on each tile.',
      },
    ],
    related: ['merge', 'split', 'page-numbers'],
  },
  {
    slug: 'page-numbers',
    name: 'Page numbers',
    h1: 'Add page numbers to a PDF',
    metaTitle: 'Add page numbers to a PDF without uploading',
    metaDescription:
      'Add clean page numbers to any PDF in your browser. Pick the corner, format, starting number, and size. No uploads, no account, free to use.',
    blurb: 'Add clean, consistent numbering to any PDF. Pick the corner, format, and starting number.',
    intro:
      'Put a number on every page — bottom center, top right, wherever it belongs. Choose a format and Sheaf stamps it on top of the existing page.',
    category: 'edit',
    icon: 'page-numbers',
    keywords: ['add page numbers to pdf', 'pdf page numbering', 'number pdf pages', 'pdf page numbers without upload'],
    steps: [
      {
        title: 'Load one PDF',
        body: 'Drop the document into the tool. Sheaf reads its page count and shows you the options.',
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
    related: ['watermark', 'organize', 'merge'],
  },
  {
    slug: 'watermark',
    name: 'Watermark PDF',
    h1: 'Watermark a PDF',
    metaTitle: 'Watermark a PDF without uploading it',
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
        body: 'Sheaf draws the watermark into a new copy of the PDF. The original file is never modified.',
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
    related: ['page-numbers', 'compress', 'merge'],
  },
  {
    slug: 'images-to-pdf',
    name: 'Images to PDF',
    h1: 'Turn images into a PDF',
    metaTitle: 'Convert JPG and PNG images to PDF privately',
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
    related: ['pdf-to-images', 'merge', 'compress'],
  },
  {
    slug: 'pdf-to-images',
    name: 'PDF to images',
    h1: 'Convert PDF pages to images',
    metaTitle: 'PDF to JPG or PNG without uploading',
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
        body: 'Drop in one document and tell Sheaf which pages you want, or leave the field blank for all of them.',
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
    related: ['images-to-pdf', 'split', 'compress'],
  },
  {
    slug: 'compress',
    name: 'Compress PDF',
    h1: 'Compress a PDF',
    metaTitle: 'Compress a PDF without uploading it',
    metaDescription:
      'Shrink image-heavy PDFs in your browser. Choose a compression level and see the size before and after. Private, free to start, no uploads.',
    blurb: 'Shrink image-heavy scans and slide exports. Choose how much quality to trade.',
    intro:
      'Reduce the size of scans, photo-heavy reports, and slide exports. Sheaf re-renders each page as a compressed image and rebuilds the PDF locally.',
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
        body: 'Sheaf shows the before and after size. If the result is not smaller, keep your original — the tool tells you.',
      },
    ],
    faqs: [
      {
        q: 'Will my text stay selectable after compression?',
        a: 'No. This compressor rasterizes pages, so text becomes part of an image. That is what makes it effective on scans, but it also means searchable text will be lost. Keep the original for archiving.',
      },
      {
        q: 'Why did my file get bigger?',
        a: 'A PDF that is already optimized may not benefit from re-rendering at the chosen settings. Try a stronger level, or keep the original. Sheaf will tell you when the output is larger.',
      },
      {
        q: 'Is compression done on your servers?',
        a: 'No. Rendering and rebuilding happen in your browser using pdf.js and pdf-lib. The file never travels over the network.',
      },
    ],
    related: ['merge', 'pdf-to-images', 'organize'],
  },
  {
    slug: 'rotate',
    name: 'Rotate PDF',
    h1: 'Rotate PDF pages',
    metaTitle: 'Rotate a PDF without uploading it',
    metaDescription:
      'Turn sideways scans and upside-down pages the right way up. Rotate every page or just a few, in your browser. Free, private, no upload.',
    blurb: 'Fix sideways scans and upside-down pages without reprinting or re-scanning.',
    intro:
      'Choose a quarter turn, a half turn, or three quarters, then apply it to every page or only the ones that need it. Sheaf writes the rotation into a new copy.',
    category: 'organize',
    icon: 'rotate',
    keywords: ['rotate pdf', 'turn pdf pages', 'fix sideways pdf', 'rotate pdf without upload'],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in the document. Sheaf reads its page count without rendering every page.',
      },
      {
        title: 'Choose the turn',
        body: 'Pick 90°, 180°, or 270°, then apply it to all pages or a custom range.',
      },
      {
        title: 'Download the fixed copy',
        body: 'The rotation is saved into a new PDF. The original file stays untouched.',
      },
    ],
    faqs: [
      {
        q: 'Does rotating reduce quality?',
        a: 'No. Sheaf changes the page’s rotation flag. Text and images are not re-rendered, so quality stays exactly as it was.',
      },
      {
        q: 'Can I rotate only one page?',
        a: 'Yes. Choose Custom and type the page number or a range such as 2-4. The other pages keep their current rotation.',
      },
      {
        q: 'Why does a page look different in another viewer?',
        a: 'A few viewers ignore page rotation flags. Check the downloaded file in a standard reader before you share it.',
      },
    ],
    related: ['organize', 'crop', 'extract-pages'],
  },
  {
    slug: 'crop',
    name: 'Crop PDF',
    h1: 'Crop PDF pages',
    metaTitle: 'Crop PDF margins without uploading',
    metaDescription:
      'Trim white margins and scanner borders from a PDF in your browser. Set the crop for every page or a range, then download. No uploads, free.',
    blurb: 'Trim scanner borders and wasteful margins so the page fits the content.',
    intro:
      'Set how much to remove from each edge, in millimetres, and apply it to the pages you choose. Cropping changes the visible page box; the hidden content is not erased.',
    category: 'organize',
    icon: 'crop',
    keywords: ['crop pdf', 'trim pdf margins', 'crop pdf pages', 'crop pdf without upload'],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in the document. Sheaf reads the page size so the margins can be checked before processing.',
      },
      {
        title: 'Set the margins',
        body: 'Use a 10 mm or 20 mm preset, or type a different amount for each edge. Apply it to all pages or a custom range.',
      },
      {
        title: 'Download the cropped copy',
        body: 'Sheaf writes a new visible page box into a fresh PDF. The original file is never modified.',
      },
    ],
    faqs: [
      {
        q: 'Does cropping delete the hidden content?',
        a: 'No. It changes the visible page area. The content outside the crop box remains in the file. If you need to remove sensitive content permanently, use Redact PDF.',
      },
      {
        q: 'Can I crop different pages differently?',
        a: 'Not in one run. Crop one range, download the result, then repeat on the new file. For a full page-by-page workflow, split the document first.',
      },
      {
        q: 'What unit should I use?',
        a: 'The form uses millimetres because they are easy to judge on paper. Sheaf converts them to PDF points; 10 mm is about 28 points.',
      },
    ],
    related: ['rotate', 'organize', 'redact'],
  },
  {
    slug: 'extract-pages',
    name: 'Extract pages',
    h1: 'Extract pages from a PDF',
    metaTitle: 'Extract PDF pages into a new file',
    metaDescription:
      'Pull selected pages out of a PDF into a clean new document. Keep the order you choose, without uploading the file. Free and private.',
    blurb: 'Pull the pages you need into a clean new PDF, in the order you choose.',
    intro:
      'Choose pages by number or range, and Sheaf copies them into a new document. Nothing is re-rendered, so quality stays exactly as it was.',
    category: 'organize',
    icon: 'extract-pages',
    keywords: ['extract pdf pages', 'pull pages from pdf', 'save pdf pages', 'extract pages without upload'],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in the document. Sheaf reads the page count and shows the range field.',
      },
      {
        title: 'Choose the pages',
        body: 'Type a list or range such as 1-3, 7, 10-. The pages are copied in the order you enter them.',
      },
      {
        title: 'Download the new PDF',
        body: 'The selected pages become one new file. The original document is left untouched.',
      },
    ],
    faqs: [
      {
        q: 'Can I extract pages in a different order?',
        a: 'The pages are copied in the order you type them, so 3, 1, 2 gives you that order. For a full visual reorder, use Organize PDF.',
      },
      {
        q: 'Are forms and bookmarks kept?',
        a: 'Visible page content is kept. Document-level bookmarks, some form behaviour, and attachments may not carry into the new file. Keep the original if those matter.',
      },
      {
        q: 'Can I extract from a password-protected PDF?',
        a: 'Unlock it first with Unlock PDF, then extract the pages you need. Sheaf cannot read an encrypted file without the password.',
      },
    ],
    related: ['split', 'delete-pages', 'organize'],
  },
  {
    slug: 'delete-pages',
    name: 'Delete pages',
    h1: 'Delete pages from a PDF',
    metaTitle: 'Delete PDF pages without uploading',
    metaDescription:
      'Remove blank, duplicate, or unwanted pages from a PDF in your browser. Keep the rest exactly as it was. Free, private, no upload.',
    blurb: 'Remove blank, duplicate, or unwanted pages and keep the rest untouched.',
    intro:
      'Type the pages to remove, or choose odd or even pages, and Sheaf rebuilds the document without them. At least one page must remain.',
    category: 'organize',
    icon: 'delete-pages',
    keywords: ['delete pdf pages', 'remove pages from pdf', 'delete blank pdf pages', 'remove pdf pages without upload'],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in the document. Sheaf reads the page count so every number can be checked.',
      },
      {
        title: 'Mark the pages to remove',
        body: 'Type pages or ranges, or choose odd or even pages. The form refuses a selection that would remove every page.',
      },
      {
        title: 'Download the shorter PDF',
        body: 'Sheaf copies the remaining pages into a new file. The original is never changed.',
      },
    ],
    faqs: [
      {
        q: 'Can I delete every page?',
        a: 'No. A PDF needs at least one page, so Sheaf stops with a clear message before processing. Leave at least one page in the document.',
      },
      {
        q: 'Is the deleted content still recoverable?',
        a: 'Not from the new file. The removed pages are not copied into the output. Keep the original until you have checked the result.',
      },
      {
        q: 'Can I remove blank pages automatically?',
        a: 'Sheaf does not guess which pages are blank, because a page that looks empty may contain a stamp or a scanned signature. Use odd/even or a custom range and check the result.',
      },
    ],
    related: ['extract-pages', 'split', 'organize'],
  },
  {
    slug: 'repair',
    name: 'Repair PDF',
    h1: 'Repair a damaged PDF',
    metaTitle: 'Repair a damaged PDF in your browser',
    metaDescription:
      'Rebuild a PDF with a broken cross-reference table or minor structural damage. Tolerant local repair, no uploads, free to try.',
    blurb: 'Rebuild a PDF that will not open because of a broken index or minor damage.',
    intro:
      'Sheaf reads the file with a tolerant parser and writes a fresh copy. It can fix broken cross-reference tables and small structural problems; it cannot recover pages that are missing.',
    category: 'organize',
    icon: 'repair',
    keywords: ['repair pdf', 'fix damaged pdf', 'pdf wont open', 'repair pdf without upload'],
    steps: [
      {
        title: 'Load the damaged file',
        body: 'Drop in the PDF. Sheaf checks the header and tries a tolerant read instead of refusing immediately.',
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
        a: 'Unlock it first. Sheaf needs the password to read the file, and repair does not bypass encryption.',
      },
      {
        q: 'Will repair change the pages?',
        a: 'No. It re-saves readable objects. Text, images, and page sizes are preserved as far as the parser can read them.',
      },
    ],
    related: ['unlock', 'flatten', 'compress'],
  },
  {
    slug: 'compare',
    name: 'Compare PDF',
    h1: 'Compare two PDFs',
    metaTitle: 'Compare two PDFs and find changed pages',
    metaDescription:
      'See which pages changed between two versions of a PDF. Page-by-page pixel comparison, a changed-page list, no uploads. Free and private.',
    blurb: 'See exactly which pages changed between two versions of a document.',
    intro:
      'Load the old and new files. Sheaf renders each page, compares them pixel by pixel, and lists the pages that moved. Useful for contracts, proofs, and reports.',
    category: 'organize',
    icon: 'compare',
    keywords: ['compare pdf', 'pdf diff', 'compare two pdfs', 'pdf comparison without upload'],
    steps: [
      {
        title: 'Add both versions',
        body: 'Drop in the original and the revised PDF. Sheaf reads both page counts before comparing.',
      },
      {
        title: 'Run the comparison',
        body: 'Each pair of pages is rendered at the same resolution and checked for pixel differences.',
      },
      {
        title: 'Review the changed pages',
        body: 'The result lists changed pages and flags pages that exist in only one file. Download the report and keep it with the revision.',
      },
    ],
    faqs: [
      {
        q: 'How does the comparison work?',
        a: 'Both pages are rendered to images at the same resolution and compared pixel by pixel. A page is marked changed when more than a small threshold of pixels differ. It is a visual comparison, not a text diff.',
      },
      {
        q: 'Will a text-only change be detected?',
        a: 'Yes, if it changes the rendered page. A moved footer, a changed comma, or a different signature image all count. A change that is invisible at the chosen resolution may be missed.',
      },
      {
        q: 'What if the documents have different page counts?',
        a: 'Sheaf compares the pages they share and flags the extra pages as added or removed. It does not try to align shifted content across pages.',
      },
    ],
    related: ['merge', 'split', 'redact'],
  },
  {
    slug: 'flatten',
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
    related: ['compress', 'protect', 'pdf-to-images'],
  },
  {
    slug: 'pdf-to-pdfa',
    name: 'PDF to PDF/A',
    h1: 'Convert a PDF to PDF/A',
    metaTitle: 'Convert PDF to PDF/A for archiving',
    metaDescription:
      'Prepare a PDF for long-term archiving with PDF/A-2B or PDF/A-3B conversion. Runs in your browser, no uploads. Free to try.',
    blurb: 'Prepare a PDF for long-term archiving with a PDF/A profile.',
    intro:
      'PDF/A restricts features that make long-term display unreliable. Sheaf converts the file locally and writes archival metadata. Check the result with your organisation’s validator before relying on it.',
    category: 'optimize',
    icon: 'pdf-to-pdfa',
    keywords: ['pdf to pdfa', 'pdf a conversion', 'archive pdf', 'pdfa 2b', 'pdfa 3b'],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in the document you want to archive. Sheaf reads it locally with the PDF/A converter.',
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
        a: 'No tool can promise that for every file. Sheaf applies the profile and archival metadata, but complex transparency, unusual fonts, or non-standard colour spaces may still fail a strict validator.',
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
    related: ['compress', 'flatten', 'protect'],
  },
  {
    slug: 'sign',
    name: 'Sign PDF',
    h1: 'Sign a PDF',
    metaTitle: 'Sign a PDF without uploading it',
    metaDescription:
      'Draw or upload a signature and place it on any page. Add it to more pages, then download the signed PDF. Local, private, free.',
    blurb: 'Draw or upload a signature and place it exactly where it belongs.',
    intro:
      'Draw with a mouse, stylus, or finger, or upload a transparent PNG. Click the page to place the signature, adjust its width, and add as many placements as you need.',
    category: 'edit',
    icon: 'sign',
    keywords: ['sign pdf', 'add signature to pdf', 'electronic signature pdf', 'sign pdf without upload'],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in the document. Sheaf renders the page so you can place the signature accurately.',
      },
      {
        title: 'Create your signature',
        body: 'Draw in the box, or upload a PNG with a transparent background. Pick black or blue ink.',
      },
      {
        title: 'Place and download',
        body: 'Click the page to place the signature, choose its width, and add it to more pages if needed. Download the signed copy.',
      },
    ],
    faqs: [
      {
        q: 'Is this a legal digital signature?',
        a: 'It is a visible signature image, not a certificate-based digital signature. It does not prove who signed or detect later changes. For contracts that require a verified signature, use a qualified e-signature service.',
      },
      {
        q: 'Can I sign more than one page?',
        a: 'Yes. Place the signature on each page you need, then download once. Each placement is saved into the PDF.',
      },
      {
        q: 'Does the signature stay editable?',
        a: 'No. It is drawn into the page content. Keep the original if you may need to move or remove it later.',
      },
    ],
    related: ['fill-forms', 'annotate', 'protect'],
  },
  {
    slug: 'fill-forms',
    name: 'Fill forms',
    h1: 'Fill PDF form fields',
    metaTitle: 'Fill PDF forms without uploading',
    metaDescription:
      'Fill text fields, checkboxes, and dropdowns in a PDF form, then download a completed copy or flatten it. Runs locally, free.',
    blurb: 'Complete interactive PDF forms without printing them or uploading them.',
    intro:
      'Sheaf lists the form fields it can read, then writes your answers into the document. You can keep the form editable or flatten it into a fixed copy.',
    category: 'edit',
    icon: 'fill-forms',
    keywords: ['fill pdf form', 'pdf form filler', 'fill pdf without upload', 'flatten pdf form'],
    steps: [
      {
        title: 'Load the form',
        body: 'Drop in a PDF with AcroForm fields. Sheaf lists the fields it can read.',
      },
      {
        title: 'Fill the fields',
        body: 'Type text, tick checkboxes, and choose dropdown values. Required fields are marked.',
      },
      {
        title: 'Download or flatten',
        body: 'Save an editable copy, or flatten the form so the answers become part of the page.',
      },
    ],
    faqs: [
      {
        q: 'Which forms are supported?',
        a: 'Standard AcroForm fields: text, checkbox, radio, dropdown, and option lists. XFA forms, which some government systems use, are not supported.',
      },
      {
        q: 'Can I save and continue later?',
        a: 'No. Everything stays in this tab and is cleared when you start over or close the page. Finish the form in one sitting.',
      },
      {
        q: 'What does flatten do?',
        a: 'It turns the filled fields into page content, so the answers can no longer be changed. Keep an editable copy if you may need to correct something.',
      },
    ],
    related: ['sign', 'annotate', 'protect'],
  },
  {
    slug: 'redact',
    name: 'Redact PDF',
    h1: 'Redact a PDF',
    metaTitle: 'Redact PDF content permanently',
    metaDescription:
      'Draw boxes over sensitive text and remove it from the file. Pages are rasterized so the hidden content is gone. Local, private, free.',
    blurb: 'Draw boxes over sensitive text and remove it from the file for good.',
    intro:
      'Mark each area to remove, then Sheaf rasterizes the page without that content. The output has no hidden text under the black boxes, which is the difference between redaction and a marker pen.',
    category: 'edit',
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
        body: 'Sheaf renders the pages and removes the marked content from the output. Check every page before sharing.',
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
    related: ['crop', 'protect', 'flatten'],
  },
  {
    slug: 'annotate',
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
    related: ['sign', 'fill-forms', 'redact'],
  },
  {
    slug: 'protect',
    name: 'Protect PDF',
    h1: 'Protect a PDF with a password',
    metaTitle: 'Password-protect a PDF privately',
    metaDescription:
      'Add AES-256 password protection and choose what recipients can print, copy, or change. Runs in your browser. No uploads, free.',
    blurb: 'Lock a PDF with a password and decide what recipients may do with it.',
    intro:
      'Set an open password, choose whether printing and copying are allowed, and download an encrypted copy. The password never leaves your device.',
    category: 'edit',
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
        body: 'Sheaf writes an AES-256 encrypted PDF. Store the password safely; it cannot be recovered.',
      },
    ],
    faqs: [
      {
        q: 'What happens if I lose the password?',
        a: 'There is no recovery. Sheaf does not store passwords, so keep a copy in a password manager before you share the file.',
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
    related: ['unlock', 'redact', 'sign'],
  },
  {
    slug: 'unlock',
    name: 'Unlock PDF',
    h1: 'Unlock a PDF',
    metaTitle: 'Remove a PDF password you know',
    metaDescription:
      'Remove password protection from a PDF you own, in your browser. Enter the password once and download an unlocked copy. No uploads.',
    blurb: 'Remove password protection from a PDF when you know the password.',
    intro:
      'Enter the current password and Sheaf saves a clean, unencrypted copy. Use it only on documents you have permission to modify.',
    category: 'edit',
    icon: 'unlock',
    keywords: ['unlock pdf', 'remove pdf password', 'decrypt pdf', 'unlock pdf without upload'],
    steps: [
      {
        title: 'Load the protected PDF',
        body: 'Drop in the file. Sheaf asks for the password it needs to read it.',
      },
      {
        title: 'Enter the password',
        body: 'Type the current open password. A wrong password produces a clear message and does not use a task.',
      },
      {
        title: 'Download the unlocked copy',
        body: 'Sheaf saves the readable document without encryption. Anyone with the new file can open it.',
      },
    ],
    faqs: [
      {
        q: 'Can Sheaf crack a password I do not know?',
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
    related: ['protect', 'repair', 'fill-forms'],
  },
  {
    slug: 'ocr-pdf',
    name: 'OCR PDF',
    h1: 'Make a scanned PDF searchable',
    metaTitle: 'OCR a scanned PDF in your browser',
    metaDescription:
      'Recognise text in scanned PDFs and add an invisible searchable layer. Ten languages, local processing, no document uploads.',
    blurb: 'Turn a scan into a searchable PDF with an invisible text layer.',
    intro:
      'Sheaf renders each page, recognises the text with Tesseract, and adds an invisible word layer. The page looks the same, but you can search and copy the text.',
    category: 'edit',
    icon: 'ocr-pdf',
    keywords: ['ocr pdf', 'searchable pdf', 'scanned pdf to text', 'ocr without upload'],
    steps: [
      {
        title: 'Load the scan',
        body: 'Drop in a scanned or image-only PDF. Clear, straight pages recognise best.',
      },
      {
        title: 'Choose the language',
        body: 'Pick the language of the document. The first run downloads that language model.',
      },
      {
        title: 'Download the searchable PDF',
        body: 'Sheaf adds an invisible text layer and saves a new file. Check a few words before relying on it.',
      },
    ],
    faqs: [
      {
        q: 'Is my PDF uploaded for OCR?',
        a: 'No. The pages are rendered and recognised in this tab. Only the public language model is downloaded on first use.',
      },
      {
        q: 'How accurate is the text?',
        a: 'It depends on scan quality, resolution, and language. Clean 300 DPI scans work well; handwriting, faint print, and complex layouts are less reliable.',
      },
      {
        q: 'Why is Arabic or Hindi different?',
        a: 'Tesseract can recognise those languages, but the bundled Noto Sans font does not include their glyphs, so the invisible searchable layer is unavailable. Sheaf returns the recognised text for copy or download instead.',
      },
    ],
    related: ['pdf-to-text', 'flatten', 'scan-to-pdf'],
  },
  {
    slug: 'pdf-to-text',
    name: 'PDF to text',
    h1: 'Convert a PDF to text',
    metaTitle: 'PDF to text without uploading',
    metaDescription:
      'Extract selectable text from a PDF into a clean .txt file. Preserve page breaks and reading order. Runs in your browser. Free.',
    blurb: 'Pull the selectable text out of a PDF and save it as a clean text file.',
    intro:
      'Sheaf reads the text layer, groups characters into lines, and writes a plain-text file with a form feed between pages. Scans without a text layer need OCR instead.',
    category: 'convert',
    icon: 'pdf-to-text',
    keywords: ['pdf to text', 'extract text from pdf', 'pdf to txt', 'pdf text without upload'],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in a text-based PDF. Sheaf reads the text layer without rendering the pages.',
      },
      {
        title: 'Extract the text',
        body: 'Characters are grouped into lines using their position on the page. Simple layouts keep their reading order; columns may interleave.',
      },
      {
        title: 'Download the .txt file',
        body: 'The result is plain UTF-8 text with a page break between pages. Nothing is uploaded.',
      },
    ],
    faqs: [
      {
        q: 'Why is the text empty?',
        a: 'The PDF is probably a scan or an image. Use OCR PDF first, then convert the searchable result.',
      },
      {
        q: 'Will the layout be preserved?',
        a: 'No. Plain text keeps line breaks and page breaks, but columns, tables, and exact spacing are simplified.',
      },
      {
        q: 'Is the text still private?',
        a: 'Yes. Extraction happens in this tab with pdf.js. Nothing is uploaded.',
      },
    ],
    related: ['ocr-pdf', 'pdf-to-word', 'pdf-to-markdown'],
  },
  {
    slug: 'pdf-to-word',
    name: 'PDF to Word',
    h1: 'Convert a PDF to Word',
    metaTitle: 'PDF to Word without uploading',
    metaDescription:
      'Turn a text-based PDF into an editable .docx file. Headings are inferred and page breaks preserved. Runs locally, free.',
    blurb: 'Turn a text-based PDF into an editable Word document.',
    intro:
      'Sheaf extracts the text, infers headings from font size, and writes a .docx with page breaks. Images and exact layout are not preserved; this is a clean text conversion, not a pixel-perfect rebuild.',
    category: 'convert',
    icon: 'pdf-to-word',
    keywords: ['pdf to word', 'pdf to docx', 'convert pdf to editable word', 'pdf to word without upload'],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in a text-based PDF. Scans need OCR first so there is a text layer to convert.',
      },
      {
        title: 'Choose the structure',
        body: 'Keep page breaks, and let Sheaf infer headings from the size of each line.',
      },
      {
        title: 'Download the .docx',
        body: 'The result opens in Word, Google Docs, LibreOffice, and Pages. Edit it like any other document.',
      },
    ],
    faqs: [
      {
        q: 'Will the layout match the PDF?',
        a: 'Not exactly. Paragraphs, headings, and page breaks are rebuilt. Columns, tables, images, and custom fonts may not match.',
      },
      {
        q: 'Can it convert a scanned PDF?',
        a: 'Not directly. Run OCR PDF first to add a text layer, then convert the searchable file.',
      },
      {
        q: 'Can I edit the result?',
        a: 'Yes. The .docx is a normal Word document. Check the text and reapply any styling that matters before sharing it.',
      },
    ],
    related: ['pdf-to-text', 'pdf-to-markdown', 'ocr-pdf'],
  },
  {
    slug: 'pdf-to-excel',
    name: 'PDF to Excel',
    h1: 'Convert a PDF to Excel',
    metaTitle: 'PDF to Excel without uploading',
    metaDescription:
      'Turn PDF text into an .xlsx workbook, one sheet per page. Rows and columns are inferred from position. Local and private.',
    blurb: 'Turn PDF text into a spreadsheet you can sort, filter, and edit.',
    intro:
      'Sheaf extracts lines and writes them into an .xlsx workbook, with one sheet per page by default. Table columns are inferred from spacing, so simple tables work best.',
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
    slug: 'pdf-to-powerpoint',
    name: 'PDF to PowerPoint',
    h1: 'Convert a PDF to PowerPoint',
    metaTitle: 'PDF to PowerPoint without uploading',
    metaDescription:
      'Turn each PDF page into a 16:9 slide image in a .pptx deck. Choose the resolution and download. Runs locally, free.',
    blurb: 'Turn each PDF page into a slide you can present or rearrange.',
    intro:
      'Sheaf renders every page as a high-resolution image and places it on a 16:9 slide. The text is not editable, but the deck is reliable and looks exactly like the PDF.',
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
    related: ['pdf-to-images', 'powerpoint-to-pdf', 'pdf-to-word'],
  },
  {
    slug: 'pdf-to-markdown',
    name: 'PDF to Markdown',
    h1: 'Convert a PDF to Markdown',
    metaTitle: 'PDF to Markdown without uploading',
    metaDescription:
      'Turn a text-based PDF into clean Markdown with inferred headings, lists, and paragraphs. Local, private, free.',
    blurb: 'Turn a text-based PDF into Markdown for docs, wikis, and static sites.',
    intro:
      'Sheaf extracts the text, infers heading levels from font size, and writes Markdown. Lists and paragraphs are simplified; tables and images are not reconstructed.',
    category: 'convert',
    icon: 'pdf-to-markdown',
    keywords: ['pdf to markdown', 'pdf to md', 'convert pdf to markdown', 'pdf markdown without upload'],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in a text-based PDF. The converter works from the text layer, not from page images.',
      },
      {
        title: 'Let Sheaf infer the structure',
        body: 'The largest text becomes a level-one heading, with smaller levels below it. Lists and paragraphs are kept readable.',
      },
      {
        title: 'Download the .md file',
        body: 'The result is plain UTF-8 Markdown for GitHub, Obsidian, Hugo, or any editor.',
      },
    ],
    faqs: [
      {
        q: 'How are headings chosen?',
        a: 'The largest text on the page becomes a level-one heading, with smaller levels below it. A document with unusual typography may need manual cleanup.',
      },
      {
        q: 'Are tables and images included?',
        a: 'No. The converter focuses on readable text. Use PDF to Word or PDF to Excel for tables, and PDF to Images for pictures.',
      },
      {
        q: 'Can I use the result in a static site?',
        a: 'Yes. The .md file is plain Markdown and works with GitHub, Obsidian, Hugo, and most site generators.',
      },
    ],
    related: ['pdf-to-text', 'pdf-to-word', 'markdown-to-pdf'],
  },
  {
    slug: 'word-to-pdf',
    name: 'Word to PDF',
    h1: 'Convert Word to PDF',
    metaTitle: 'Word to PDF without uploading',
    metaDescription:
      'Turn a .docx file into a PDF in your browser. Headings, paragraphs, lists, and images are laid out locally. No uploads, free.',
    blurb: 'Turn a Word document into a PDF without sending it to a converter site.',
    intro:
      'Sheaf reads the .docx with mammoth, lays out the HTML with the same engine as the HTML tool, and writes a PDF. Complex Word layouts, columns, and custom fonts are simplified.',
    category: 'convert',
    icon: 'word-to-pdf',
    keywords: ['word to pdf', 'docx to pdf', 'convert word to pdf', 'word to pdf without upload'],
    steps: [
      {
        title: 'Load the Word file',
        body: 'Drop in a .docx document. The old binary .doc format is not supported.',
      },
      {
        title: 'Lay out the content',
        body: 'Headings, paragraphs, lists, tables, and images are converted to a clean single-column PDF.',
      },
      {
        title: 'Download the PDF',
        body: 'The file is written locally and saved to your device. Nothing is uploaded.',
      },
    ],
    faqs: [
      {
        q: 'Does it support .doc files?',
        a: 'No. Save the file as .docx in Word or LibreOffice first. The old binary .doc format is not supported.',
      },
      {
        q: 'Will the layout match Word exactly?',
        a: 'Not exactly. Headings, paragraphs, lists, tables, and images are preserved in a clean single-column layout. Columns, text boxes, headers, footers, and custom fonts may be simplified.',
      },
      {
        q: 'Are tracked changes included?',
        a: 'No. The converter reads the current document content. Accept or reject changes in Word before converting if the markup matters.',
      },
    ],
    related: ['pdf-to-word', 'html-to-pdf', 'markdown-to-pdf'],
  },
  {
    slug: 'excel-to-pdf',
    name: 'Excel to PDF',
    h1: 'Convert Excel to PDF',
    metaTitle: 'Excel to PDF without uploading',
    metaDescription:
      'Turn an .xlsx workbook into a PDF with readable tables, repeated headers, and landscape pages when needed. Local, private, free.',
    blurb: 'Turn a spreadsheet into a PDF that prints cleanly, without uploads.',
    intro:
      'Sheaf reads the workbook, lays out each sheet as a table, and picks landscape when the sheet is wide. Formulas are shown as their stored values; charts and pivot tables are not rendered.',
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
        a: 'No. Sheaf reads the values stored in the workbook by Excel. If a formula has not been calculated and saved, the cell may be empty.',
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
    related: ['pdf-to-excel', 'word-to-pdf', 'powerpoint-to-pdf'],
  },
  {
    slug: 'powerpoint-to-pdf',
    name: 'PowerPoint to PDF',
    h1: 'Convert PowerPoint to PDF',
    metaTitle: 'PowerPoint to PDF without uploading',
    metaDescription:
      'Turn a .pptx deck into a PDF with slide-sized pages, text boxes, and images. Runs in your browser. No uploads, free.',
    blurb: 'Turn a slide deck into a PDF that opens anywhere.',
    intro:
      'Sheaf reads the .pptx, lays out text boxes and images on slide-sized pages, and writes a PDF. Charts, SmartArt, animations, and exact theme effects are simplified.',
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
    related: ['pdf-to-powerpoint', 'word-to-pdf', 'excel-to-pdf'],
  },
  {
    slug: 'html-to-pdf',
    name: 'HTML to PDF',
    h1: 'Convert HTML to PDF',
    metaTitle: 'HTML to PDF without uploading',
    metaDescription:
      'Turn HTML into a PDF with headings, paragraphs, lists, tables, and images. Paste markup or load a file. Local, private, free.',
    blurb: 'Turn HTML into a clean PDF without sending the page to a server.',
    intro:
      'Paste HTML or load a local .html file. Sheaf lays out the readable content with Noto Sans and writes a PDF. CSS is simplified, JavaScript is not run, and remote images may be omitted.',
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
        a: 'Not yet. Sheaf does not fetch pages from the web, because that would send the request to a third party and often fails on modern sites. Save the page as HTML and load the file instead.',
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
    related: ['markdown-to-pdf', 'word-to-pdf', 'text-to-pdf'],
  },
  {
    slug: 'text-to-pdf',
    name: 'Text to PDF',
    h1: 'Convert text to PDF',
    metaTitle: 'Text to PDF without uploading',
    metaDescription:
      'Turn plain text into a clean, paginated PDF with a readable font and sensible margins. Paste text or load a .txt file. Free.',
    blurb: 'Turn plain text into a tidy, paginated PDF in a readable font.',
    intro:
      'Paste text or load a .txt file. Sheaf wraps the lines, preserves blank lines, and paginates with Noto Sans. No formatting is invented.',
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
    related: ['markdown-to-pdf', 'html-to-pdf', 'word-to-pdf'],
  },
  {
    slug: 'markdown-to-pdf',
    name: 'Markdown to PDF',
    h1: 'Convert Markdown to PDF',
    metaTitle: 'Markdown to PDF without uploading',
    metaDescription:
      'Turn Markdown into a clean PDF with headings, lists, tables, code blocks, and quotes. Paste or load a .md file. Local, private, free.',
    blurb: 'Turn Markdown into a clean PDF for sharing, printing, or review.',
    intro:
      'Sheaf renders GitHub-flavoured Markdown with marked, then lays it out with the HTML engine. Headings, lists, tables, code blocks, and quotes are supported.',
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
    related: ['html-to-pdf', 'pdf-to-markdown', 'text-to-pdf'],
  },
  {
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
        body: 'Sheaf builds one PDF with consistent pages. The images never leave your device.',
      },
    ],
    faqs: [
      {
        q: 'Is the camera always on?',
        a: 'No. It starts only when you press Start camera and stops when you close the scanner or leave the page. Sheaf never records audio or video.',
      },
      {
        q: 'Can I use existing photos?',
        a: 'Yes. Add JPG or PNG images from your device, crop them, and arrange the order before building the PDF.',
      },
      {
        q: 'Does it remove shadows and perspective?',
        a: 'Sheaf applies a light contrast and background cleanup. It does not do full perspective correction, so hold the phone parallel to the page for the best result.',
      },
    ],
    related: ['images-to-pdf', 'ocr-pdf', 'compress'],
  },
];

export const TOOL_MAP: Record<string, Tool> = Object.fromEntries(TOOLS.map((tool) => [tool.slug, tool]));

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
