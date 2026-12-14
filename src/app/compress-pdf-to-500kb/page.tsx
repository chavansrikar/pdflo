import {
  CompressToSizeLanding,
  compressSizeMetadata,
  getCompressSizePreset,
} from '@/app/compress-pdf-to-[size]/landing';

const preset = getCompressSizePreset('500kb')!;

export const metadata = compressSizeMetadata(preset);

export default function CompressPdfTo500kbPage() {
  return <CompressToSizeLanding preset={preset} />;
}
