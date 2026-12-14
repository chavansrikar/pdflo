import {
  CompressToSizeLanding,
  compressSizeMetadata,
  getCompressSizePreset,
} from '@/app/compress-pdf-to-[size]/landing';

const preset = getCompressSizePreset('100kb')!;

export const metadata = compressSizeMetadata(preset);

export default function CompressPdfTo100kbPage() {
  return <CompressToSizeLanding preset={preset} />;
}
