export type ToolCategory = 'organize' | 'edit' | 'convert' | 'optimize';

export type ToolIconName =
  | 'merge'
  | 'split'
  | 'organize'
  | 'page-numbers'
  | 'watermark'
  | 'images-to-pdf'
  | 'pdf-to-images'
  | 'compress';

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
