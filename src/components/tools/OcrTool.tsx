'use client';

import { useState } from 'react';
import { Download, ScanText } from 'lucide-react';
import { Alert, Badge, Button, Field, Select } from '@/components/ui';
import { SimplePdfTool } from './SimplePdfTool';
import { OCR_LANGUAGES, ocrPdf, type OcrLanguage, type OcrResult } from '@/lib/pdf/ocr';
import { bytesToBlob, downloadBlob } from '@/lib/pdf/download';
import { formatBytes, safeBaseName } from '@/lib/format';

const PREVIEW_CHARS = 4_000;

export function OcrTool() {
  const [language, setLanguage] = useState<OcrLanguage>('eng');
  const [dpi, setDpi] = useState(200);
  const [report, setReport] = useState<OcrResult | null>(null);

  function clearReport() {
    setReport(null);
  }

  function downloadText() {
    if (!report) return;
    const blob = new Blob([report.text], { type: 'text/plain;charset=utf-8' });
    downloadBlob(blob, `${report.searchable ? 'ocr-text' : 'recognised-text'}.txt`);
  }

  return (
    <SimplePdfTool
      tool="ocr-pdf"
      runLabel="Make searchable PDF"
      runNote="The first run downloads a language model. Your PDF stays in this tab."
      action={async (file, progress) => {
        setReport(null);
        const result = await ocrPdf(
          { name: file.name, data: file.data },
          { language, dpi },
          (done, total, label) => progress(done, total, label),
        );
        setReport(result);
        return {
          name: `${safeBaseName(file.name)}-ocr.pdf`,
          blob: bytesToBlob(result.bytes),
          meta: `${file.pages} ${file.pages === 1 ? 'page' : 'pages'} · ${formatBytes(result.bytes.byteLength)}`,
          note: result.note,
        };
      }}
      onReset={clearReport}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Document language" hint="Pick the language printed in the scan. Extra languages need a separate run.">
          <Select
            value={language}
            onChange={(event) => setLanguage(event.target.value as OcrLanguage)}
          >
            {OCR_LANGUAGES.map((entry) => (
              <option key={entry.code} value={entry.code}>
                {entry.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Recognition detail" hint="200 DPI is accurate for most scans. Use 250 DPI for small print.">
          <Select value={dpi} onChange={(event) => setDpi(Number(event.target.value))}>
            <option value={150}>Fast · 150 DPI</option>
            <option value={200}>Balanced · 200 DPI</option>
            <option value={250}>Small print · 250 DPI</option>
          </Select>
        </Field>
      </div>

      <p className="mt-3 flex items-start gap-2 rounded-xl bg-cream px-3.5 py-3 text-xs leading-relaxed text-ink-muted">
        <ScanText className="mt-0.5 h-4 w-4 shrink-0 text-mint-700" aria-hidden="true" />
        OCR reads up to 40 pages at a time. Each page becomes a clear image with an invisible text
        layer, so search and copy work while the page looks the same.
      </p>

      {report ? (
        <div className="mt-4 rounded-2xl border border-line bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-medium text-ink">Recognised text</p>
              <p className="mt-1 text-xs text-ink-muted">
                {report.pages.length} {report.pages.length === 1 ? 'page' : 'pages'} ·{' '}
                {Math.round(
                  report.pages.reduce((sum, page) => sum + page.confidence, 0) / Math.max(1, report.pages.length),
                )}
                % average confidence
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={report.searchable ? 'mint' : 'amber'}>
                {report.searchable ? 'Searchable PDF' : 'Text layer incomplete'}
              </Badge>
              <Button type="button" size="sm" variant="outline" onClick={downloadText}>
                <Download className="h-4 w-4" aria-hidden="true" />
                Download text
              </Button>
            </div>
          </div>

          <div className="mt-3 max-h-64 overflow-auto rounded-xl bg-cream p-3">
            <pre className="whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-ink-soft">
              {report.text.length > PREVIEW_CHARS
                ? `${report.text.slice(0, PREVIEW_CHARS)}\n\n… ${report.text.length - PREVIEW_CHARS} more characters in the download.`
                : report.text || 'No text was recognised. Try a sharper scan or a different language.'}
            </pre>
          </div>

          {report.pages.some((page) => page.confidence < 60) ? (
            <Alert tone="warning" className="mt-3">
              Some pages scored below 60% confidence. A straighter, brighter scan usually improves
              accuracy.
            </Alert>
          ) : null}
        </div>
      ) : null}
    </SimplePdfTool>
  );
}
