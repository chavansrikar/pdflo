import {
  CompressToSizeLanding,
  compressSizeMetadata,
  getCompressSizePreset,
} from '@/app/compress-pdf-to-[size]/landing';

const preset = getCompressSizePreset('2mb')!;

export const metadata = compressSizeMetadata(preset);

export default function CompressPdfTo2mbPage() {
  return <CompressToSizeLanding preset={preset} />;
}
