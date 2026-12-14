import type { Tool } from '../types';

/**
 * Optimize tools. Edit names, SEO copy, steps, FAQs, and related
 * links here. Every slug must also exist in the component map in
 * `src/components/tools/registry.tsx`; typecheck enforces the pairing.
 */
export const OPTIMIZE_TOOLS = [
  {
    slug: 'compress-pdf',
    amount: 0,
    name: 'Compress PDF',
    h1: 'Compress a PDF',
    metaTitle: 'Compress PDF Online — Reduce PDF File Size Free',
    metaDescription:
      'Shrink image-heavy PDFs in your browser. Choose a compression level and see the size before and after. Private, free forever, no uploads.',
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
    related: ['merge-pdf', 'resize-pdf', 'grayscale-pdf'],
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
    related: ['compress-pdf', 'pdf-to-jpg', 'clean-pdf', 'invert-pdf'],
  },

  {
    amount: 0,
    slug: 'repair-pdf',
    name: 'Repair PDF',
    h1: 'Repair a damaged PDF',
    metaTitle: 'Repair a damaged PDF in your browser',
    metaDescription:
      'Rebuild a PDF with a broken cross-reference table or minor structural damage. Tolerant local repair, no uploads, free forever.',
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
    related: ['compress-pdf', 'grayscale-pdf', 'pdf-to-jpg'],
  },

  {
    amount: 0,
    slug: 'pdf-to-pdfa',
    name: 'PDF to PDF/A',
    h1: 'Convert a PDF to PDF/A',
    metaTitle: 'Convert PDF to PDF/A for archiving',
    metaDescription:
      'Prepare a PDF for long-term archiving with PDF/A-2B or PDF/A-3B conversion. Runs in your browser, no uploads. Free forever.',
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
    related: ['pdf-attachments', 'flatten-pdf', 'protect-pdf'],
  },

  {
    amount: 0,
    slug: 'invert-pdf',
    name: 'Invert PDF',
    h1: 'Invert a PDF for dark-mode reading',
    metaTitle: 'Invert PDF Online — Dark Mode PDF Free & Private',
    metaDescription:
      'Invert a PDF for dark-mode reading in your browser. White backgrounds become black, so it is best on screen, not for printing. Pages are rasterized and text is not selectable. No uploads.',
    blurb: 'Flip a PDF to dark mode: white becomes black and every colour inverts.',
    intro:
      'For reading at night or in a dark room, inverting turns a white page black and flips every other colour to its complement. Each page is rendered and rebuilt as an image, so text stops being selectable — and a black background is very ink-heavy if you print it.',
    category: 'optimize',
    icon: 'invert',
    keywords: ['invert pdf', 'dark mode pdf', 'negative pdf', 'invert pdf colours', 'invert pdf colors without upload'],
    steps: [
      {
        title: 'Add a PDF',
        body: 'Drop in the document you want to read in dark mode. It stays on your device and is never uploaded.',
      },
      {
        title: 'Invert',
        body: 'Every page is rendered, colour-inverted, and rebuilt locally. White backgrounds become black, so check that photos and charts still read clearly.',
      },
      {
        title: 'Download',
        body: 'Save the inverted copy for reading on screen. Keep and print your original — the inverted copy wastes a lot of ink.',
      },
    ],
    faqs: [
      {
        q: 'Will text stay selectable after inverting?',
        a: 'No. Pages are rebuilt as images, so text becomes pixels and is no longer searchable or copyable. Keep the original if you need a text layer.',
      },
      {
        q: 'Why is the inverted copy bad to print?',
        a: 'Inverting turns white page backgrounds black. On screen that is the point of dark mode, but on paper it means covering almost every sheet in ink. Print the original instead.',
      },
      {
        q: 'Is the PDF uploaded to invert it?',
        a: 'No. Rendering, inverting, and rebuilding happen locally in this browser tab.',
      },
    ],
    related: ['grayscale-pdf', 'compress-pdf', 'repair-pdf'],
  },
  {
    slug: 'deskew-pdf',
    amount: 0,
    name: 'Deskew PDF',
    h1: 'Deskew a PDF — straighten crooked scans',
    metaTitle: 'Deskew PDF Online — Straighten Crooked Scans Free',
    metaDescription: 'Measure and straighten skewed scan pages in your browser. Each page is rotated by its detected angle and rebuilt locally. No uploads, free forever.',
    blurb: 'Straighten pages that scanned in crooked, page by page.',
    intro: 'PDFNest measures the skew of every page with a projection-profile scan, rotates it straight, and rebuilds the page as an image with a white margin — nothing is cropped. The result note lists the correction applied per page.',
    category: 'optimize',
    icon: 'rotate',
    keywords: ['deskew pdf', 'straighten pdf', 'fix crooked scan pdf', 'deskew pdf without upload', 'rotate scanned pages straight'],
    steps: [
      { title: 'Load the scan', body: 'Drop in the crooked scanned PDF. Each page is measured independently.' },
      { title: 'Pick the largest skew', body: 'Allow ±10° for typical scans, or ±15° for hand-placed pages. Higher resolution measures more precisely but runs slower.' },
      { title: 'Download', body: 'Pages come back straightened and rebuilt as images; the note lists the angle corrected on every page.' },
    ],
    faqs: [
      { q: 'Is the text still selectable afterwards?', a: 'No. Straightened pages are rebuilt as images, so run Make PDF searchable (OCR) afterwards if you need selectable text.' },
      { q: 'Will content be cropped?', a: 'No. The page grows by a white margin so the full rotated page fits.' },
      { q: 'Is one angle applied to the whole document?', a: 'No. Skew is measured per page, so mixed scans straighten correctly.' },
    ],
    related: ['compress-pdf', 'rotate-pdf', 'make-pdf-searchable'],
  },
] as const satisfies readonly Tool[];
