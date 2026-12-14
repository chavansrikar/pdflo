import type { Tool } from '../types';

/**
 * Edit tools. Edit names, SEO copy, steps, FAQs, and related
 * links here. Every slug must also exist in the component map in
 * `src/components/tools/registry.tsx`; typecheck enforces the pairing.
 */
export const EDIT_TOOLS = [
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
    related: ['clean-pdf', 'pdf-to-word', 'compress-pdf', 'pdf-info'],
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
    related: ['watermark-pdf', 'organize-pdf', 'add-page-labels', 'bates-numbering'],
  },

  {
    slug: 'watermark-pdf',
    amount: 0,
    name: 'Watermark PDF',
    h1: 'Watermark a PDF',
    metaTitle: 'Add Watermark to PDF Online — Free & Private',
    metaDescription:
      'Stamp DRAFT, CONFIDENTIAL, or your company name across a PDF in your browser. Control opacity, angle, size, and pages. No uploads, free forever.',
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
    related: ['add-header-footer-to-pdf', 'watermark-pdf', 'add-page-numbers-to-pdf', 'verify-signatures'],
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
    related: ['sign-pdf', 'add-header-footer-to-pdf', 'clean-pdf', 'create-fillable-form'],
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
    related: ['sign-pdf', 'fill-pdf-forms', 'edit-pdf'],
  },

  {
    slug: 'edit-pdf',
    amount: 0,
    name: 'Edit PDF Online',
    h1: 'Edit a PDF online',
    metaTitle: 'Edit PDF Online — Free, No Upload',
    metaDescription:
      'Open a PDF in your browser to inspect pages, fix text line by line, and OCR scanned pages. Edits are covered and retyped locally — no upload, no account.',
    blurb: 'Open a PDF, fix its text line by line, and save a corrected copy — entirely in your browser.',
    intro:
      'Load one PDF to open the built-in editor. Double-click a line on the page or type in the Edit text tab, run OCR on scanned pages, then save an edited copy. The original file is never changed and nothing is uploaded.',
    category: 'edit',
    icon: 'annotate',
    keywords: [
      'edit pdf online',
      'edit text in pdf',
      'change text in pdf',
      'pdf editor without upload',
      'edit pdf in browser',
    ],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in one PDF. It is read from your device and opened in the editor — nothing is uploaded.',
      },
      {
        title: 'Edit the text',
        body: 'Double-click a line on the page or type in the Edit text tab. Scanned pages with no text layer can be recognized first with the OCR tab.',
      },
      {
        title: 'Save a copy',
        body: 'Use “Save edited copy” in the editor to download the corrected PDF. Your original file stays untouched.',
      },
    ],
    faqs: [
      {
        q: 'How does text editing work?',
        a: 'Each changed line is covered with a patch and retyped in Helvetica at its original position, so the page layout stays put. Keep replacements a similar length to the original line, and keep the original file: this is a cover-and-retype edit, not a way to truly remove text, and editing a signed PDF invalidates its signature.',
      },
      {
        q: 'Which pages and text does it support?',
        a: 'Unrotated pages only — edits on rotated pages are skipped when you save. Latin (WinAnsi) text works best; right-to-left scripts, complex fonts, and characters outside that set may be replaced or laid out incorrectly. Pages keep their original images and layout.',
      },
      {
        q: 'Can I edit a scanned PDF?',
        a: 'Scans have no selectable text to edit directly. Open the OCR tab in the editor, recognize the page, then correct the recognized lines in the Edit text tab before saving.',
      },
      {
        q: 'Is my PDF uploaded, and is the original changed?',
        a: 'No. Inspection, text editing, and OCR all run inside your browser tab and the edited copy is built locally, so the original file is never modified. Password-protected PDFs cannot be opened until the password is removed with the app that created them.',
      },
    ],
    related: ['annotate-pdf', 'sign-pdf', 'fill-pdf-forms'],
  },
  {
    slug: 'pdf-attachments',
    amount: 0,
    name: 'PDF Attachments',
    h1: 'Add, extract, or remove PDF attachments',
    metaTitle: 'PDF Attachments — Embed, Extract & Remove Files Free',
    metaDescription:
      'Embed files inside a PDF, extract the files already attached to one, or remove them completely. Works locally in your browser — no upload, free.',
    blurb: 'Pull files embedded in a PDF out into a ZIP, tuck new files inside one, or strip attachments away for good.',
    intro:
      'Many PDFs carry hidden cargo: invoices, spreadsheets, and source files embedded at document level. List what is inside, download it byte-for-byte, embed your own files (up to 25 MB each), or remove selected attachments with their bytes pruned from the output. Page-level file attachments are not covered. Everything runs in this tab.',
    category: 'edit',
    icon: 'attachments',
    keywords: [
      'pdf attachments',
      'embed file in pdf',
      'extract embedded files from pdf',
      'remove attachments from pdf',
      'pdf embedded files viewer',
    ],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in one PDF. PDFNest lists the files embedded at document level — name and size — without sending anything anywhere.',
      },
      {
        title: 'Choose an action',
        body: 'Extract downloads the embedded files (zipped when there are several). Embed tucks your files inside the PDF. Remove deletes selected files and prunes their bytes from the result.',
      },
      {
        title: 'Download the result',
        body: 'Extracted files keep their original bytes. Embedded or cleaned PDFs download as a new file; the original is never changed.',
      },
    ],
    faqs: [
      {
        q: 'What kinds of files can be embedded?',
        a: 'Any file type — spreadsheets, images, text, even other PDFs — up to 25 MB per file and 50 files at a time. Duplicate names are renamed automatically (invoice-2.txt, and so on).',
      },
      {
        q: 'Does removing an attachment really delete its contents?',
        a: 'Yes. Removal unlinks the name-tree entry and prunes unreachable objects from the output, then saves without object streams, so the removed bytes are not hiding elsewhere in the file. Use Clean PDF when you also want metadata, scripts, and annotations stripped.',
      },
      {
        q: 'My PDF was made by another app — will its attachments show?',
        a: 'Standard document-level embedded files (the kind Adobe, Word, and pdf-lib write) are listed and extracted with their original bytes, including Flate-compressed streams, which are decoded locally. Files attached to individual pages are not covered.',
      },
      {
        q: 'Are my files uploaded?',
        a: 'Never. Listing, extraction, embedding, and removal all run with pdf-lib inside your browser tab. There is no upload endpoint, and embedded files stay on your device unless you download them.',
      },
    ],
    related: ['clean-pdf', 'pdf-to-pdfa', 'fill-pdf-forms'],
  },

  {
    slug: 'flip-pdf',
    amount: 0,
    name: 'Flip PDF',
    h1: 'Flip PDF pages',
    metaTitle: 'Flip PDF Online — Mirror Pages Horizontally or Vertically',
    metaDescription:
      'Flip every PDF page left-right, top-bottom, or both in your browser. Same-size mirrored pages, text preserved, no upload or account.',
    blurb: 'Mirror every page left-right, top-bottom, or both — without rotating it.',
    intro:
      'Fix a page that was scanned mirrored, or flip a design for printing. Each page is mirrored onto a new page of the same size; text and images stay sharp, and nothing leaves your device.',
    category: 'edit',
    icon: 'flip',
    keywords: [
      'flip pdf',
      'mirror pdf',
      'flip pdf pages',
      'horizontal flip pdf',
      'vertical flip pdf',
      'mirror pdf online',
    ],
    steps: [
      {
        title: 'Load one PDF',
        body: 'Drop in the document. It is read locally in your browser tab and never uploaded.',
      },
      {
        title: 'Choose the flip',
        body: 'Pick Horizontal to swap left and right, Vertical to swap top and bottom, or Both to mirror on both axes.',
      },
      {
        title: 'Download the flipped copy',
        body: 'Every page is mirrored onto a new page of the same size. The original file is never changed.',
      },
    ],
    faqs: [
      {
        q: 'Is flipping the same as rotating?',
        a: 'No. Rotating turns a page (90°, 180°, or 270°); flipping mirrors it. A horizontal flip swaps left and right — like looking in a mirror — so text reads backwards. Flipping both axes looks like a 180° turn, but the content is still mirrored rather than rotated. Use Rotate PDF to turn a page instead.',
      },
      {
        q: 'Does the text stay in the file?',
        a: 'Yes. Pages are re-laid-out as embedded content on new same-size pages, so text remains text rather than becoming a picture of the page. Because the layout is rebuilt, editing tools may treat flipped text specially — mirrored text can be handled differently by editors that fix text line by line.',
      },
      {
        q: 'Will the page size or quality change?',
        a: 'No. Output pages keep the exact size of the source pages, and the content is embedded as vector PDF, not screenshots, so text and images stay sharp. The file size may differ slightly because each page is stored as embedded content.',
      },
      {
        q: 'Is my PDF uploaded?',
        a: 'No. The flip runs with pdf-lib inside your browser tab. There is no upload endpoint and no account. If the PDF is digitally signed, flipping also invalidates the signature, as with any edit.',
      },
    ],
    related: ['rotate-pdf', 'crop-pdf', 'organize-pdf'],
  },
  {
    slug: 'pdf-info',
    amount: 0,
    name: 'PDF Info',
    h1: 'Inspect PDF document information',
    metaTitle: 'PDF Info — View Pages, Fonts, Metadata & Attachments',
    metaDescription:
      'See a PDF at a glance: version, page count and sizes, fonts, metadata, encryption, forms, bookmarks, and embedded files. Read locally — no upload.',
    blurb: 'Version, page sizes, fonts, metadata, encryption, and hidden attachments — everything a PDF carries, in one table.',
    intro:
      'Drop in one PDF to read its document information instantly: PDF version, page count and sizes, embedded fonts, title/author/subject/keywords and dates, whether it is encrypted, whether it has fillable forms or bookmarks, and which files are embedded inside it. Protected files still report their structure without the password. Results can be copied as JSON.',
    category: 'edit',
    icon: 'pdf-info',
    keywords: [
      'pdf information viewer',
      'pdf metadata viewer',
      'check pdf fonts',
      'pdf page size checker',
      'is my pdf encrypted',
      'pdf inspector online',
    ],
    steps: [
      {
        title: 'Load the PDF',
        body: 'Drop in one file. Details are read from the document structure in this tab — nothing is uploaded.',
      },
      {
        title: 'Read the report',
        body: 'Version, pages and sizes, fonts, metadata, encryption, forms, bookmarks, and embedded files appear in one table.',
      },
      {
        title: 'Copy if needed',
        body: 'Copy the whole report as JSON for support tickets, archival records, or preflight checks.',
      },
    ],
    faqs: [
      {
        q: 'Can it inspect a password-protected PDF?',
        a: 'Partly. The version, page count, sizes, and metadata that sit outside the encryption are still reported. Font names and embedded files need the open password, so use Unlock PDF first for the full picture.',
      },
      {
        q: 'Where does the metadata come from?',
        a: 'The document’s Info dictionary (title, author, subject, keywords, creator, producer, and dates) as written by whichever app produced the file. Empty fields simply mean the producer did not set them.',
      },
      {
        q: 'Does inspecting change the file?',
        a: 'No. The tool only reads. Your file is never modified, and details are computed locally in your browser.',
      },
      {
        q: 'Is this a PDF/A or PDF/UA compliance check?',
        a: 'No — this is an information viewer, not a validator. For archival conversion use PDF to PDF/A, and keep originals for regulated archives.',
      },
    ],
    related: ['edit-pdf-metadata', 'clean-pdf', 'pdf-attachments'],
  },
  {
    slug: 'create-fillable-form',
    amount: 0,
    name: 'Create Fillable Form',
    h1: 'Create a fillable PDF form',
    metaTitle: 'Create Fillable Form Online — Free, Private, No Upload',
    metaDescription: 'Add editable text and checkbox fields to a PDF in your browser. Place each field by page and coordinates, then download a fillable AcroForm copy. Nothing is uploaded.',
    blurb: 'Turn a plain PDF into a fillable form — add text boxes and checkboxes where you need them, locally.',
    intro: 'Place standard AcroForm text and checkbox fields on any page by page number and coordinates (points from the bottom-left). The result stays editable in any PDF reader, and the original file is untouched.',
    category: 'edit',
    icon: 'annotate',
    keywords: ['create fillable pdf form', 'add form fields to pdf', 'make pdf fillable', 'add text field to pdf', 'add checkbox to pdf'],
    steps: [
      { title: 'Load the PDF', body: 'Drop in the document that should become fillable.' },
      { title: 'Add your fields', body: 'For each field choose text or checkbox, a name, page, and position in points, then “Add field”. Repeat for every field.' },
      { title: 'Download', body: 'PDFNest writes real AcroForm fields into a copy and saves it to your device. Open it in a PDF reader to fill the fields.' },
    ],
    faqs: [
      { q: 'What kind of form does this create?', a: 'Standard editable AcroForm text fields and checkboxes that work in common PDF readers. It does not create XFA forms, JavaScript calculations, or dropdowns.' },
      { q: 'Does it find blank lines or boxes for me?', a: 'No. There is no auto-detection — you place each field yourself by page number and coordinates in points (72 pt = 1 inch, measured from the bottom-left; A4 is about 595 × 842 pt).' },
      { q: 'Why does the tool mention Helvetica?', a: 'Field appearances are drawn with the built-in Helvetica font covering Latin letters and accents. Characters outside that set cannot be drawn in appearances.' },
    ],
    related: ['sign-pdf', 'fill-pdf-forms', 'annotate-pdf'],
  },
  {
    slug: 'bates-numbering',
    amount: 0,
    name: 'Bates Numbering',
    h1: 'Add Bates numbers to a PDF',
    metaTitle: 'Bates Numbering Online — Legal Discovery Stamps Free',
    metaDescription: 'Stamp sequential Bates numbers on every PDF page in your browser. Set the starting number, prefix, digits, and corner. No uploads, free forever.',
    blurb: 'Stamp sequential Bates numbers (e.g. CASE-000001) on every page for discovery productions.',
    intro: 'One increment per page in order, stamped in the corner you choose with a live first-to-last preview. The stamp is an added text layer; your original text is untouched.',
    category: 'edit',
    icon: 'page-numbers',
    keywords: ['bates numbering', 'bates stamp pdf', 'bates numbers generator', 'legal pdf numbering without upload'],
    steps: [
      { title: 'Load one PDF', body: 'Drop in the document to number. Productions spanning several files: number each file to continue the sequence.' },
      { title: 'Set the stamp', body: 'Choose the starting number, prefix, digits, corner, and size. The preview shows the first and last labels.' },
      { title: 'Download', body: 'Every page gets the next number in order, saved locally as a new PDF.' },
    ],
    faqs: [
      { q: 'How does the counter work?', a: 'Each page increments by one from your start number. If the count outgrows the digit width it widens (999999 → 1000000) instead of truncating.' },
      { q: 'Can I continue a number run across files?', a: 'Yes — set the start number for each file to where the previous file ended. One PDF is processed at a time.' },
      { q: 'Is my text still selectable?', a: 'Yes. Bates stamps are drawn as a text layer on top; nothing is rasterized and no text is removed.' },
    ],
    related: ['add-page-numbers-to-pdf', 'watermark-pdf', 'add-header-footer-to-pdf'],
  },
] as const satisfies readonly Tool[];
