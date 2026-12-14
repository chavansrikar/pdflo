import type { Tool } from '../types';

/**
 * Security tools. Edit names, SEO copy, steps, FAQs, and related
 * links here. Every slug must also exist in the component map in
 * `src/components/tools/registry.tsx`; typecheck enforces the pairing.
 */
export const SECURE_TOOLS = [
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
    related: ['edit-pdf-metadata', 'compress-pdf', 'pdf-attachments'],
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
    slug: 'verify-signatures',
    amount: 0,
    name: 'Inspect PDF Signatures',
    h1: 'Check a PDF for digital signatures',
    metaTitle: 'Inspect PDF Signatures — Free, Private, Local',
    metaDescription: 'List the digital signature fields in a PDF: filter, signing date, recorded signer text, and byte-range coverage. Presence and structure only — no cryptographic validation. Runs locally, no upload.',
    blurb: 'See whether a PDF really carries digital signatures, when they were applied, and how much of the file they cover.',
    intro: 'Drop in one PDF to list its digital signature fields: filter and subfilter, signing date, signer name/reason/location text, signature-contents size, and whether its ByteRange covers the whole file. This is presence and structure only — it never checks cryptographic validity.',
    category: 'secure',
    icon: 'protect',
    keywords: ['check pdf signature', 'is this pdf digitally signed', 'pdf signature inspector', 'verify pdf signatures online', 'byte range pdf signature'],
    steps: [
      { title: 'Load the PDF', body: 'Drop in one file. Signature fields are read from the AcroForm structure in this tab — nothing is uploaded.' },
      { title: 'Inspect signatures', body: 'Run the check to list each signature field with its filter, date, recorded text, contents size, and byte-range coverage.' },
      { title: 'Download the report (optional)', body: 'Save the findings as a JSON report including the note that cryptographic validity was not checked.' },
    ],
    faqs: [
      { q: 'Does this verify that a signature is valid?', a: 'No. It reports presence and structure only. It does not parse the PKCS#7 data, check the certificate chain, or recompute the digest. Use a dedicated validator such as Adobe Acrobat for cryptographic validity.' },
      { q: 'What does “Covers whole file” mean?', a: 'The ByteRange starts at byte 0 and its last signed byte is the final byte of the file. “Partial coverage” means some bytes sit outside the signed ranges — normal for incrementally updated files, but worth noticing.' },
      { q: 'The PDF shows a signature image but the tool found none. Why?', a: 'A drawn, typed, or stamped signature is page content, not a digital signature. Real digital signatures live in AcroForm signature fields with a signature dictionary.' },
      { q: 'Is my PDF uploaded or changed?', a: 'No. Inspection is read-only and runs locally in your browser.' },
    ],
    related: ['protect-pdf', 'sign-pdf', 'clean-pdf'],
  },
] as const satisfies readonly Tool[];
