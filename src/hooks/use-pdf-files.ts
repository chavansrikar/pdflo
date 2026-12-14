'use client';

import { useCallback, useState } from 'react';
import { friendlyError, PdfError } from '@/lib/pdf/errors';
import { getPageCount, readPdfFile } from '@/lib/pdf/io';
import { uid } from '@/lib/format';

export type PdfItem = {
  id: string;
  name: string;
  size: number;
  data: Uint8Array;
  pages: number;
};

export type PdfItemPatch = Partial<Pick<PdfItem, 'name' | 'size' | 'data' | 'pages'>>;

/**
 * Single-PDF selection with validation and page counting.
 *
 * `tolerant` (used only by the repair tool) skips page-count validation on
 * drop: a damaged file would fail the strict load before repair ever runs.
 * The file is stored with `pages: 0` ("unknown") and the tool must say so
 * until the tolerant repair loader reports a real count. Size, extension,
 * and the `%PDF-` header check in readPdfFile still apply.
 */
export function useSinglePdf({
  allowEncrypted = false,
  tolerant = false,
}: { allowEncrypted?: boolean; tolerant?: boolean } = {}) {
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
      const pages = tolerant
        ? 0
        : await getPageCount(source.data, { ignoreEncryption: allowEncrypted });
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
  }, [allowEncrypted, tolerant]);

  const clear = useCallback(() => {
    setFile(null);
    setFileError(null);
  }, []);

  const replace = useCallback((patch: PdfItemPatch) => {
    setFile((current) => {
      if (!current) return current;
      return {
        ...current,
        ...(patch.name !== undefined ? { name: patch.name } : {}),
        ...(patch.size !== undefined ? { size: patch.size } : {}),
        ...(patch.data !== undefined ? { data: patch.data } : {}),
        ...(patch.pages !== undefined ? { pages: patch.pages } : {}),
      };
    });
  }, []);

  return { file, addFiles, clear, replace, fileError, loadingFile, setFileError, setFile };
}

/**
 * Aggregate ceiling for files held in memory in multi mode. Each file is
 * capped at 200 MB by `readPdfFile`, but thirty of those would exhaust a
 * browser tab, so additions that would push the held total past 400 MB are
 * rejected instead of silently evicting files the user already picked.
 */
const MAX_TOTAL_PDF_BYTES = 400 * 1024 * 1024;

/** Multiple-PDF selection, preserving order, for the merge tool. */
export function useMultiPdf() {
  const [items, setItems] = useState<PdfItem[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [loadingFile, setLoadingFile] = useState(false);
  const totalBytes = items.reduce((sum, item) => sum + item.size, 0);

  const addFiles = useCallback(async (files: File[]) => {
    if (!files.length) return;
    setFileError(null);
    setLoadingFile(true);

    const next: PdfItem[] = [];
    const errors: string[] = [];
    // Held bytes plus this batch's accepted files, so a single drop cannot
    // slip past the aggregate cap one file at a time.
    let runningTotal = totalBytes;

    for (const candidate of files) {
      try {
        const source = await readPdfFile(candidate);
        if (runningTotal + candidate.size > MAX_TOTAL_PDF_BYTES) {
          throw new PdfError(
            'Adding this file would bring the total over the 400 MB limit. Remove some files first, then try again.',
            'too-large',
          );
        }
        const pages = await getPageCount(source.data);
        runningTotal += candidate.size;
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
  }, [totalBytes]);

  const remove = useCallback((id: string) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const reorder = useCallback((from: number, to: number) => {
    setItems((current) => {
      if (from === to || from < 0 || to < 0 || from >= current.length || to >= current.length) {
        return current;
      }
      const next = [...current];
      const [moved] = next.splice(from, 1);
      if (!moved) return current;
      next.splice(to, 0, moved);
      return next;
    });
  }, []);

  const replace = useCallback((id: string, patch: PdfItemPatch) => {
    setItems((current) =>
      current.map((item) => {
        if (item.id !== id) return item;
        return {
          ...item,
          ...(patch.name !== undefined ? { name: patch.name } : {}),
          ...(patch.size !== undefined ? { size: patch.size } : {}),
          ...(patch.data !== undefined ? { data: patch.data } : {}),
          ...(patch.pages !== undefined ? { pages: patch.pages } : {}),
        };
      }),
    );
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

  return { items, addFiles, remove, move, reorder, replace, clear, fileError, loadingFile, setFileError, totalBytes };
}
