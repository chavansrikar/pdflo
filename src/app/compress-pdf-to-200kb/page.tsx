import {
  CompressToSizeLanding,
  compressSizeMetadata,
  getCompressSizePreset,
} from '@/app/compress-pdf-to-[size]/landing';

const preset = getCompressSizePreset('200kb')!;

export const metadata = compressSizeMetadata(preset);

export default function CompressPdfTo200kbPage() {
  return <CompressToSizeLanding preset={preset} />;
}
