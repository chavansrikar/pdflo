import type { Tool } from '../types';

/**
 * Convert tools. Edit names, SEO copy, steps, FAQs, and related
 * links here. Every slug must also exist in the component map in
 * `src/components/tools/registry.tsx`; typecheck enforces the pairing.
 */
export const CONVERT_TOOLS = [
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
    related: ['pdf-to-jpg', 'scan-to-pdf', 'compress-pdf'],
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
    related: ['jpg-to-pdf', 'split-pdf', 'compress-pdf', 'pdf-to-svg'],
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
    related: ['pdf-to-word', 'docx-to-pdf', 'compare-pdfs', 'pdf-to-markdown', 'pdf-to-html'],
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
    related: ['pdf-to-text', 'docx-to-pdf', 'clean-pdf', 'pdf-to-epub'],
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
    related: ['pdf-to-text', 'compare-pdfs', 'clean-pdf'],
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
        a: 'Only a small CSS subset is honoured: text colour (#hex or basic named colours), bold/italic, left/centre/right alignment, and font size from inline styles or single-class rules. Complex layouts, flexbox, grid, web fonts, animations, and other selectors or colour formats are simplified or ignored.',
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

  {
    slug: 'jpeg-to-jpg',
    amount: 0,
    name: 'JPEG to JPG',
    h1: 'Convert JPEG to JPG',
    metaTitle: 'JPEG to JPG Converter — Free, Local, No Upload',
    metaDescription:
      'Rename and re-encode .jpeg files as .jpg in your browser. Pick your quality and download a ZIP. No upload, no account, no limits.',
    blurb: 'Normalize .jpeg files to the familiar .jpg extension, locally.',
    intro:
      'JPEG and JPG are the same format with different extensions. This tool gives you cleanly named .jpg files and re-encodes each image at the quality you choose.',
    category: 'convert',
    icon: 'images-to-pdf',
    keywords: ['jpeg to jpg', 'convert jpeg to jpg', '.jpeg to .jpg', 'jpeg jpg converter without upload'],
    steps: [
      {
        title: 'Add your JPEG files',
        body: 'Drop one or more .jpeg or .jpg images. Each file is handled separately, in the order you added it.',
      },
      {
        title: 'Choose a quality',
        body: 'Move the quality slider for the re-encode. Higher quality keeps more detail and produces a larger file.',
      },
      {
        title: 'Download the ZIP',
        body: 'Every image comes back with a .jpg extension. If there is more than one, they are bundled into a ZIP locally.',
      },
    ],
    faqs: [
      {
        q: 'Is there any real difference between JPEG and JPG?',
        a: 'No. Both mean the same image format; .jpg is simply the shorter extension. If the name is your only problem, you can also rename the file on your device without converting it.',
      },
      {
        q: 'Will quality be lost?',
        a: 'This tool re-encodes the pixels, so a small amount of quality can be lost. That is why the quality slider exists; use a high setting, or keep the original if no change is needed.',
      },
      {
        q: 'Are my photos uploaded?',
        a: 'No. Decoding and encoding happen in a canvas in your browser tab. Nothing is sent to a server.',
      },
    ],
    related: ['png-to-jpg', 'webp-to-jpg', 'jpg-to-pdf'],
  },

  {
    slug: 'png-to-jpg',
    amount: 0,
    name: 'PNG to JPG',
    h1: 'Convert PNG to JPG',
    metaTitle: 'PNG to JPG Converter — Free Online, No Upload',
    metaDescription:
      'Turn PNG screenshots and graphics into smaller JPG images in your browser. Choose the quality and download a ZIP. Private and free.',
    blurb: 'Make photo-like PNGs smaller and easier to share as JPG.',
    intro:
      'PNG is excellent for sharp edges and transparency, but photo-like images are often much smaller as JPG. Set the quality you want and convert as many images as you like in your own browser.',
    category: 'convert',
    icon: 'images-to-pdf',
    keywords: ['png to jpg', 'convert png to jpeg', 'png jpg converter', 'png to jpg without upload'],
    steps: [
      {
        title: 'Add PNG images',
        body: 'Drop one or more PNG files. Screenshots, photos, and graphics all work as long as your browser can decode them.',
      },
      {
        title: 'Set the quality',
        body: 'A setting around 80–90% is a good balance for photos. Lower values make smaller files with more visible artifacts.',
      },
      {
        title: 'Download your JPGs',
        body: 'Each result has a .jpg extension. Download the files individually or take them together as a ZIP.',
      },
    ],
    faqs: [
      {
        q: 'What happens to transparency?',
        a: 'JPG does not support alpha transparency. Transparent and semi-transparent pixels are flattened onto a white background before encoding.',
      },
      {
        q: 'Why is the file smaller?',
        a: 'JPG compresses photographic detail more aggressively than PNG. Text, line art, and screenshots may look better as PNG, so compare before sharing.',
      },
      {
        q: 'Does the conversion happen online?',
        a: 'No. Your PNG is decoded and written to a canvas in this tab and never uploaded.',
      },
    ],
    related: ['jpeg-to-jpg', 'webp-to-jpg', 'jpg-to-webp'],
  },

  {
    slug: 'jpg-to-png',
    amount: 0,
    name: 'JPG to PNG',
    h1: 'Convert JPG to PNG',
    metaTitle: 'JPG to PNG Converter — Free Online, No Upload',
    metaDescription:
      'Convert JPG photos to lossless PNG images right in your browser. Add several files and download a ZIP. No upload, no account.',
    blurb: 'Switch photos to lossless PNG for editing, overlays, and archiving.',
    intro:
      'PNG stores pixels without lossy compression, which is handy when you will keep editing an image or need an opaque, widely supported format. Conversion is local and unlimited.',
    category: 'convert',
    icon: 'pdf-to-images',
    keywords: ['jpg to png', 'jpeg to png', 'convert jpg to png', 'jpg png converter without upload'],
    steps: [
      {
        title: 'Add your JPG images',
        body: 'Drop one or more JPG or JPEG files. You can add more before you run the conversion.',
      },
      {
        title: 'Pick PNG as the output',
        body: 'The page starts with PNG selected. PNG ignores the quality slider because it does not throw pixel detail away.',
      },
      {
        title: 'Download the results',
        body: 'Get each .png file separately or download all of them in one ZIP built in your browser.',
      },
    ],
    faqs: [
      {
        q: 'Will this restore photo quality?',
        a: 'No. PNG preserves the pixels it is given, but it cannot recover detail already lost when the source was saved as JPG.',
      },
      {
        q: 'Will the PNG be larger?',
        a: 'Usually, yes. Photographic content often compresses much better as JPG. Use PNG when lossless storage matters more than file size.',
      },
      {
        q: 'Are the images uploaded?',
        a: 'No. The entire conversion runs in a canvas in your browser; nothing is sent anywhere.',
      },
    ],
    related: ['png-to-jpg', 'png-to-webp', 'jpg-to-pdf', 'resize-image'],
  },

  {
    slug: 'webp-to-jpg',
    amount: 0,
    name: 'WebP to JPG',
    h1: 'Convert WebP to JPG',
    metaTitle: 'WebP to JPG Converter — Free Online, No Upload',
    metaDescription:
      'Convert WebP images to widely supported JPG files in your browser. Choose your quality and download a ZIP. Private and free.',
    blurb: 'Turn WebP downloads into JPGs that work everywhere.',
    intro:
      'Some older apps and devices still do not read WebP. Convert your images to JPG with the quality you choose; the whole operation stays on your device.',
    category: 'convert',
    icon: 'images-to-pdf',
    keywords: ['webp to jpg', 'webp to jpeg', 'convert webp to jpg', 'webp jpg converter without upload'],
    steps: [
      {
        title: 'Add WebP images',
        body: 'Drop one or more WebP files. You can remove any file you did not mean to include.',
      },
      {
        title: 'Adjust the quality',
        body: 'Choose how much detail to keep in the JPG output. Around 90% is a safe default for photos.',
      },
      {
        title: 'Download your JPGs',
        body: 'Each file is written locally with a .jpg extension and offered as an individual download or a ZIP.',
      },
    ],
    faqs: [
      {
        q: 'What about transparent WebP images?',
        a: 'JPG cannot store transparency, so transparent areas become white. Choose JPG to PNG if you need the alpha channel.',
      },
      {
        q: 'Will the result look identical?',
        a: 'Not exactly. WebP and JPG are both lossy, so re-encoding may soften fine detail slightly. Higher quality reduces the difference.',
      },
      {
        q: 'Is this an online converter?',
        a: 'No. Everything runs in your browser tab, and no image is uploaded or stored by the site.',
      },
    ],
    related: ['jpeg-to-jpg', 'png-to-jpg', 'jpg-to-png'],
  },

  {
    slug: 'jpg-to-webp',
    amount: 0,
    name: 'JPG to WebP',
    h1: 'Convert JPG to WebP',
    metaTitle: 'JPG to WebP Converter — Free Online, No Upload',
    metaDescription:
      'Make smaller WebP images from JPG photos in your browser. Set the quality and download a ZIP. No upload, no account, no limits.',
    blurb: 'Shrink photos for the web by converting JPG to WebP locally.',
    intro:
      'WebP usually makes photos noticeably smaller than JPG at a similar quality. This converter writes the files in your browser, so large batches never leave your device.',
    category: 'convert',
    icon: 'pdf-to-images',
    keywords: ['jpg to webp', 'jpeg to webp', 'convert jpg to webp', 'jpg webp converter without upload'],
    steps: [
      {
        title: 'Add JPG photos',
        body: 'Drop the JPG or JPEG files you want to prepare for a website or app.',
      },
      {
        title: 'Choose WebP quality',
        body: 'Around 80% often gives a useful size saving. Raise it if you notice artifacts around text or fine edges.',
      },
      {
        title: 'Download the ZIP',
        body: 'Each result is saved as .webp. Download files one by one or take the whole batch as a ZIP.',
      },
    ],
    faqs: [
      {
        q: 'Will every browser display WebP?',
        a: 'All current major browsers support WebP, but some older apps and operating systems do not. Keep a JPG copy for those cases.',
      },
      {
        q: 'Does WebP conversion lose quality?',
        a: 'Yes, WebP is lossy at the settings offered here. The result is another re-encode of the JPG pixels, so keep the original for archiving.',
      },
      {
        q: 'Can I convert many photos at once?',
        a: 'Yes. Add up to 50 images per batch; progress is shown as each one finishes. Nothing is uploaded.',
      },
    ],
    related: ['webp-to-jpg', 'webp-to-png', 'png-to-webp'],
  },

  {
    slug: 'png-to-webp',
    amount: 0,
    name: 'PNG to WebP',
    h1: 'Convert PNG to WebP',
    metaTitle: 'PNG to WebP Converter — Free Online, No Upload',
    metaDescription:
      'Turn PNG images into smaller WebP files in your browser, with transparency preserved. Choose a quality and download a ZIP. Free.',
    blurb: 'Make web-ready WebP images from PNGs without losing transparency.',
    intro:
      'WebP can keep an alpha channel while producing much smaller files than PNG for many images. Conversion happens locally, with a quality control for the output.',
    category: 'convert',
    icon: 'pdf-to-images',
    keywords: ['png to webp', 'convert png to webp', 'png webp converter', 'png to webp without upload'],
    steps: [
      {
        title: 'Add PNG images',
        body: 'Drop one or more PNG files, including images with transparent backgrounds.',
      },
      {
        title: 'Set the quality',
        body: 'Move the slider to trade file size against detail. Transparency is kept; only colour detail is compressed.',
      },
      {
        title: 'Download the results',
        body: 'Get .webp files individually or as one ZIP. The conversions run entirely in your browser tab.',
      },
    ],
    faqs: [
      {
        q: 'Is transparency preserved?',
        a: 'Yes. WebP supports an alpha channel, so transparent PNG backgrounds stay transparent. Unlike JPG, no white fill is applied.',
      },
      {
        q: 'Is WebP lossless?',
        a: 'At the quality settings offered here it is lossy, so very fine lines may soften. For a truly lossless result, keep the PNG.',
      },
      {
        q: 'Does my browser support WebP encoding?',
        a: 'Modern browsers do. If yours cannot write WebP, the tool stops with a clear message and suggests JPG or PNG instead.',
      },
    ],
    related: ['jpg-to-webp', 'webp-to-png', 'jpg-to-pdf'],
  },

  {
    slug: 'webp-to-png',
    amount: 0,
    name: 'WebP to PNG',
    h1: 'Convert WebP to PNG',
    metaTitle: 'WebP to PNG Converter — Free Online, No Upload',
    metaDescription:
      'Convert WebP images to lossless PNG in your browser, keeping transparency. Add several files and download a ZIP. Free and private.',
    blurb: 'Save WebP images as lossless PNG for editing and archiving.',
    intro:
      'PNG is a safe choice when you need a widely supported, lossless file or plan to keep editing an image. The WebP pixels are written to PNG locally; nothing is uploaded.',
    category: 'convert',
    icon: 'pdf-to-images',
    keywords: ['webp to png', 'convert webp to png', 'webp png converter', 'webp to png without upload'],
    steps: [
      {
        title: 'Add WebP images',
        body: 'Drop one or more WebP files. Transparent backgrounds and animated first frames are read by the browser.',
      },
      {
        title: 'Choose PNG as the output',
        body: 'The page opens with PNG selected. PNG is lossless, so the quality slider is hidden for this target.',
      },
      {
        title: 'Download the PNGs',
        body: 'Download each .png file or the whole set as a ZIP. All encoding happens in this tab.',
      },
    ],
    faqs: [
      {
        q: 'Does the PNG keep transparency?',
        a: 'Yes. PNG supports an alpha channel, so transparent WebP backgrounds remain transparent.',
      },
      {
        q: 'Can this undo WebP compression?',
        a: 'No. PNG stores the decoded pixels exactly, but detail already discarded by WebP cannot be brought back.',
      },
      {
        q: 'What about animation?',
        a: 'Only the current frame is captured by the browser canvas. Animated WebP files need a dedicated animation tool to preserve every frame.',
      },
    ],
    related: ['jpg-to-png', 'png-to-webp', 'png-to-jpg'],
  },

  {
    slug: 'pdf-to-markdown',
    amount: 0,
    name: 'PDF to Markdown',
    h1: 'Convert a PDF to Markdown',
    metaTitle: 'PDF to Markdown Converter — Free Online, No Upload',
    metaDescription:
      'Turn a text-based PDF into Markdown in your browser. Headings, lists, and simple tables are inferred heuristically from text size and spacing. No upload.',
    blurb: 'Turn a PDF into Markdown with headings, lists, and simple tables inferred locally.',
    intro:
      'PDFNest reads the selectable text layer and infers Markdown structure from text size, spacing, and column alignment. It is a heuristic conversion — review the result before publishing, and make scanned PDFs searchable (OCR) first.',
    category: 'convert',
    icon: 'markdown',
    keywords: ['pdf to markdown', 'pdf to md', 'convert pdf to markdown without upload', 'private pdf markdown converter'],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in a text-based PDF. Scanned PDFs have no text layer, so run Make PDF searchable (OCR) first.',
      },
      {
        title: 'Convert to Markdown',
        body: 'Headings are inferred from larger text, bullets and numbered lines become lists, and aligned columns become tables. Optionally add page separator comments.',
      },
      {
        title: 'Download the .md',
        body: 'Preview the result, copy part of it, or download the Markdown file. Everything runs locally in your browser.',
      },
    ],
    faqs: [
      {
        q: 'How accurate is the Markdown structure?',
        a: 'It is heuristic, not exact. PDFNest infers headings from text size relative to body text, lists from bullet or numbered line starts, and simple tables from aligned columns. Complex layouts, multi-column pages, and nested lists may need a quick tidy-up.',
      },
      {
        q: 'Can it convert scanned PDFs?',
        a: 'Not directly. A scan is an image without a text layer. Run Make PDF searchable first to add OCR text, then convert the searchable copy.',
      },
      {
        q: 'Will tables survive?',
        a: 'Simple tables with aligned columns become Markdown tables. Merged cells, multi-line cells, and tables without a clear text layer may come out as plain lines instead.',
      },
      {
        q: 'Is my PDF uploaded?',
        a: 'No. Text extraction and Markdown generation run in this tab with pdf.js. There is no upload endpoint and no account.',
      },
    ],
    related: ['pdf-to-text', 'markdown-to-pdf', 'pdf-to-word'],
  },
  {
    slug: 'pdf-to-html',
    amount: 0,
    name: 'PDF to HTML',
    h1: 'Convert a PDF to HTML',
    metaTitle: 'PDF to HTML Converter — Free Online, No Upload',
    metaDescription: 'Turn a text-based PDF into a standalone HTML file in your browser. Text lines keep their position and approximate size. Images, fonts, and original styling are not carried over. No upload.',
    blurb: 'Turn a PDF text layer into a standalone HTML file with positions preserved — locally, no upload.',
    intro: 'PDFNest reads the selectable text layer and writes one HTML file: each page is a fixed-size section with its text lines positioned where the PDF placed them. It is a layout transcription, not the original page.',
    category: 'convert',
    icon: 'html-to-pdf',
    keywords: ['pdf to html', 'convert pdf to html', 'pdf to html without upload', 'private pdf html converter'],
    steps: [
      { title: 'Load the PDF', body: 'Drop in a text-based PDF (batch works too). Scanned PDFs have no text layer, so run Make PDF searchable (OCR) first.' },
      { title: 'Convert to HTML', body: 'Each page becomes a section; each text line is positioned at its PDF coordinates with its approximate font size. The file is built locally with pdf.js.' },
      { title: 'Download the .html', body: 'Open the standalone HTML file in any browser. Review before publishing — layout is approximated, not recreated.' },
    ],
    faqs: [
      { q: 'Will the HTML look exactly like the PDF?', a: 'No. It is a layout transcription of the text layer: lines keep roughly their position and size, but original fonts, colours, images, graphics, and CSS are not carried over.' },
      { q: 'Can it convert scanned PDFs?', a: 'Not directly. A scan is an image without a text layer, and PDFNest fails with a clear message instead of emitting empty HTML. Run Make PDF searchable (OCR) first.' },
      { q: 'Is my PDF uploaded?', a: 'No. Text extraction and HTML generation run in this tab with pdf.js. There is no upload endpoint and no account.' },
    ],
    related: ['pdf-to-text', 'pdf-to-word', 'html-to-pdf'],
  },
  {
    slug: 'pdf-to-epub',
    amount: 0,
    name: 'PDF to EPUB',
    h1: 'Convert a PDF to an EPUB e-book',
    metaTitle: 'PDF to EPUB Converter — Free Online, No Upload',
    metaDescription: 'Turn a text-based PDF into a reflowable EPUB e-book in your browser. One chapter per page by default, title and author carried over. No upload.',
    blurb: 'Make a reflowable EPUB from a PDF text layer — chapters per page, no upload.',
    intro: 'PDFNest reads the selectable text layer and builds a standard EPUB 3 e-book locally: one chapter per page by default, with the PDF title and author carried into the package metadata. Layout and images are not reproduced.',
    category: 'convert',
    icon: 'pdf-to-word',
    keywords: ['pdf to epub', 'pdf to ebook', 'convert pdf to epub without upload', 'private pdf epub converter'],
    steps: [
      { title: 'Load the PDF', body: 'Drop in a text-based PDF. Scanned PDFs have no text layer — run Make PDF searchable (OCR) first.' },
      { title: 'Choose pages per chapter', body: 'One chapter per page is the predictable default; group 5 or 10 pages per chapter for longer chapters.' },
      { title: 'Download the .epub', body: 'Open the file in any EPUB reader. Everything ran locally in this tab — nothing was uploaded.' },
    ],
    faqs: [
      { q: 'Will the e-book look like the PDF?', a: 'No — it reflows. EPUB text resizes to your reader and screen, so exact page layout, columns, fonts, and images are not preserved.' },
      { q: 'Can it convert scanned PDFs?', a: 'Not directly. A scan is an image with no text layer, and PDFNest does not run OCR here. Run Make PDF searchable first, then convert the searchable copy.' },
      { q: 'Is my PDF uploaded?', a: 'No. Text extraction and EPUB generation run in this tab with pdf.js. Batch mode downloads one ZIP.' },
    ],
    related: ['pdf-to-text', 'pdf-to-markdown', 'pdf-to-html'],
  },
  {
    slug: 'resize-image',
    amount: 0,
    name: 'Resize Image',
    h1: 'Resize an Image',
    metaTitle: 'Resize Image — Free Online, No Upload',
    metaDescription: 'Resize a JPG, PNG, WebP, AVIF, or SVG image by width, height, longest edge, or percentage in your browser. Aspect ratio kept. No upload, no account.',
    blurb: 'Shrink or enlarge a single image to exact pixels or a percentage, right in your browser.',
    intro: 'Set the width, height, longest edge, or a percentage and PDFNest redraws the image on a local canvas at that size. The aspect ratio never changes, and nothing is uploaded.',
    category: 'convert',
    icon: 'page-size',
    keywords: ['resize image', 'image resizer', 'resize photo online', 'resize jpg png without upload', 'shrink image dimensions'],
    steps: [
      { title: 'Add an image', body: 'Drop one JPG, PNG, WebP, AVIF, GIF, BMP, or SVG file. HEIC works where your browser can decode it.' },
      { title: 'Choose how to resize', body: 'Set a width, height, longest edge, or percentage. The aspect ratio is always kept, and the output format can be changed.' },
      { title: 'Download the resized image', body: 'The resized file is built locally in your browser and downloads immediately.' },
    ],
    faqs: [
      { q: 'Will resizing stretch my image?', a: 'No. Width, height, longest-edge, and percentage modes all preserve the original aspect ratio.' },
      { q: 'Can I make an image larger?', a: 'Yes — use a percentage over 100 or a larger pixel edge. Enlarging only spreads the existing pixels, so it cannot add detail.' },
      { q: 'Are my images uploaded?', a: 'No. Decoding and resizing happen on a canvas in this tab; nothing leaves your device.' },
    ],
    related: ['jpg-to-png', 'compress-pdf', 'jpg-to-pdf'],
  },
  {
    slug: 'pdf-to-svg',
    amount: 0,
    name: 'PDF to SVG',
    h1: 'Convert PDF pages to SVG',
    metaTitle: 'PDF to SVG Converter — Free Online, No Upload',
    metaDescription: 'Convert PDF pages to SVG files in your browser. Each page is embedded as a PNG image inside the SVG — not editable vector text. One page downloads as .svg, more as a ZIP. No upload.',
    blurb: 'Wrap each PDF page in an SVG file — as an embedded picture, not editable vector text.',
    intro: 'PDFNest renders each page locally and embeds it as a PNG inside a page-sized SVG with a white background. It looks like the PDF page, but the text is pixels, not vectors — for editable text use PDF to HTML.',
    category: 'convert',
    icon: 'pdf-to-images',
    keywords: ['pdf to svg', 'convert pdf to svg', 'pdf to svg without upload', 'private pdf to svg converter'],
    steps: [
      { title: 'Load the PDF', body: 'Drop in one PDF (up to 300 pages). Pages render in your browser tab; nothing is uploaded.' },
      { title: 'Choose the resolution', body: '150 DPI is the everyday default. 300 DPI stays sharper zoomed or printed, but the embedded PNG — and therefore the SVG — is larger.' },
      { title: 'Download the SVG or ZIP', body: 'A one-page PDF downloads as a single .svg. Multi-page PDFs come as a ZIP of SVGs, each also listed individually.' },
    ],
    faqs: [
      { q: 'Is the SVG text editable vector text?', a: 'No. Each page is embedded as a PNG image inside the SVG, so text cannot be selected, searched, or edited. For selectable text use PDF to HTML; for a plain picture use PDF to JPG.' },
      { q: 'Will the SVG stay sharp at any size?', a: 'Only as sharp as the PNG embedded in it. Choose 300 DPI for large or print use; higher DPI means a larger file.' },
      { q: 'Are my files uploaded?', a: 'No. Rendering and SVG building run locally in your browser.' },
    ],
    related: ['pdf-to-jpg', 'extract-images-from-pdf', 'pdf-to-html'],
  },
] as const satisfies readonly Tool[];
