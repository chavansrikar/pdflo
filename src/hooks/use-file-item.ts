'use client';

import { useCallback, useState } from 'react';
import { friendlyError } from '@/lib/pdf/errors';
import { uid } from '@/lib/format';

export type FileItem = {
  id: string;
  file: File;
  name: string;
  size: number;
};

const MAX_FILE_BYTES = 100 * 1024 * 1024;

/**
 * Single non-PDF file selection. Validates size and extension, but leaves
 * parsing to the tool module so a bad file produces a specific message.
 */
export function useFileItem(extensions: string[], maxBytes = MAX_FILE_BYTES) {
  const [item, setItem] = useState<FileItem | null>(null);
  const [error, setError] = useState<string | null>(null);

  const addFiles = useCallback(
    (files: File[]) => {
      const candidate = files[0];
      if (!candidate) return;
      setError(null);

      const lower = candidate.name.toLowerCase();
      const matches = extensions.some((extension) => lower.endsWith(extension.toLowerCase()));
      if (!matches) {
        setError(`Choose a ${extensions.join(' or ')} file.`);
        return;
      }
      if (candidate.size === 0) {
        setError('That file is empty. Choose a file with content.');
        return;
      }
      if (candidate.size > maxBytes) {
        setError(`This file is larger than ${Math.round(maxBytes / (1024 * 1024))} MB.`);
        return;
      }

      setItem({ id: uid(), file: candidate, name: candidate.name, size: candidate.size });
    },
    [extensions, maxBytes],
  );

  const clear = useCallback(() => {
    setItem(null);
    setError(null);
  }, []);

  return { item, addFiles, clear, error, setError };
}

export function friendlyFileError(error: unknown): string {
  return friendlyError(error);
}
