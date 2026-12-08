'use client';

import { useCallback, useState } from 'react';
import { friendlyError } from '@/lib/pdf/errors';
import { getPageCount, readPdfFile } from '@/lib/pdf/io';
import { uid } from '@/lib/format';

export type PdfItem = {
  id: string;
  name: string;
  size: number;
  data: Uint8Array;
  pages: number;
};

/** Single-PDF selection with validation and page counting. */
export function useSinglePdf(options: { allowEncrypted?: boolean } = {}) {
  const [file, setFile] = useState<PdfItem | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [loadingFile, setLoadingFile] = useState(false);

  const addFiles = useCallback(async (files: File[]) => {
    const candidate = files[0];
    if (!candidate) return;
    setFileError(null);
    setLoadingFile(true);
    try {
      const source = await readPdfFile(candidate);
      const pages = await getPageCount(source.data, {
        ignoreEncryption: options.allowEncrypted,
      });
      setFile({
        id: uid(),
        name: source.name,
        data: source.data,
        size: candidate.size,
        pages,
      });
    } catch (error) {
      setFile(null);
      setFileError(friendlyError(error));
    } finally {
      setLoadingFile(false);
    }
  }, [options.allowEncrypted]);

  const clear = useCallback(() => {
    setFile(null);
    setFileError(null);
  }, []);

  return { file, addFiles, clear, fileError, loadingFile, setFileError, setFile };
}

/** Multiple-PDF selection, preserving order, for the merge tool. */
export function useMultiPdf() {
  const [items, setItems] = useState<PdfItem[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [loadingFile, setLoadingFile] = useState(false);

  const addFiles = useCallback(async (files: File[]) => {
    if (!files.length) return;
    setFileError(null);
    setLoadingFile(true);

    const next: PdfItem[] = [];
    const errors: string[] = [];

    for (const candidate of files) {
      try {
        const source = await readPdfFile(candidate);
        const pages = await getPageCount(source.data);
        next.push({
          id: uid(),
          name: source.name,
          data: source.data,
          size: candidate.size,
          pages,
        });
      } catch (error) {
        errors.push(friendlyError(error));
      }
    }

    if (errors.length) setFileError(errors[0]!);
    if (next.length) setItems((current) => [...current, ...next]);
    setLoadingFile(false);
  }, []);

  const remove = useCallback((id: string) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const move = useCallback((index: number, direction: -1 | 1) => {
    setItems((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      const [moved] = next.splice(index, 1);
      if (moved) next.splice(target, 0, moved);
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    setItems([]);
    setFileError(null);
  }, []);

  return { items, addFiles, remove, move, clear, fileError, loadingFile, setFileError };
}
