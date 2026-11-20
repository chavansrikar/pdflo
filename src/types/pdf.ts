export type PdfBytes = Uint8Array;

export type PdfInput = {
  name: string;
  data: Uint8Array;
};

export type NamedBytes = {
  name: string;
  data: Uint8Array;
};

export type ProgressCallback = (completed: number, total: number) => void;

export type OutputFile = {
  name: string;
  data: Uint8Array;
  mime?: string;
};

export type ToolResult = {
  name: string;
  /** Single-file result. Omit when returning multiple outputs. */
  blob?: Blob;
  meta?: string;
  note?: string;
  /** Multiple results, offered as individual downloads and an optional ZIP. */
  outputs?: OutputFile[];
  /** Which download is presented as the primary action. */
  outputMode?: 'zip' | 'individual';
};
