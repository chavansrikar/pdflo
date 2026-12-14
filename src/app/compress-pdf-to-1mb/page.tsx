import {
  CompressToSizeLanding,
  compressSizeMetadata,
  getCompressSizePreset,
} from '@/app/compress-pdf-to-[size]/landing';

const preset = getCompressSizePreset('1mb')!;

export const metadata = compressSizeMetadata(preset);

export default function CompressPdfTo1mbPage() {
  return <CompressToSizeLanding preset={preset} />;
}
