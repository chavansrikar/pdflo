'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { EditableLine } from '@/lib/pdf/edit';
import {
  ocrBlocksToEditableLines,
  type OcrBlock,
  type OcrGeometry,
} from '@/lib/pdf/ocr';

type OcrResult = { data: { text: string; blocks: OcrBlock[] | null } };

type OcrWorker = {
  recognize: (
    image: HTMLCanvasElement,
    options?: Record<string, unknown>,
    output?: Record<string, boolean>,
  ) => Promise<OcrResult>;
  terminate: () => Promise<unknown>;
};

/**
 * Owns the tesseract.js worker lifecycle. Assets are served from
 * /tesseract/*, which is populated from node_modules at install/build time,
 * so recognition never needs a CDN and the page image never leaves the tab.
 */
export function useOcr() {
  const workerRef = useRef<OcrWorker | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(
    () => () => {
      void workerRef.current?.terminate();
      workerRef.current = null;
    },
    [],
  );

  const recognize = useCallback(
    async (canvas: HTMLCanvasElement, geometry: OcrGeometry): Promise<EditableLine[]> => {
      setBusy(true);
      setError(null);
      setProgress(0);
      setStatus('Preparing the page…');

      try {
        if (!workerRef.current) {
          setStatus('Loading the OCR engine (one-time download)…');
          const { createWorker } = await import('tesseract.js');
          workerRef.current = (await createWorker('eng', 1, {
            workerPath: '/tesseract/worker.min.js',
            corePath: '/tesseract/core',
            langPath: '/tesseract/lang',
            logger: (message: { status: string; progress: number }) => {
              setStatus(
                message.status === 'recognizing text'
                  ? 'Reading the page…'
                  : message.status.replace(/_/g, ' '),
              );
              if (message.status === 'recognizing text') setProgress(message.progress);
            },
          })) as OcrWorker;
        }

        const { data } = await workerRef.current.recognize(canvas, {}, { text: true, blocks: true });
        setProgress(1);
        return ocrBlocksToEditableLines(data.blocks ?? [], canvas, geometry);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : 'OCR could not run on this page.');
        return [];
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  return { busy, progress, status, error, recognize };
}
