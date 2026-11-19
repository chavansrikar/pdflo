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

export type ToolResult = {
  name: string;
  blob: Blob;
  meta?: string;
  note?: string;
};
