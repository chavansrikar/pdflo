import {
  Combine,
  Crop,
  FileImage,
  FileStack,
  FileText,
  FileType2,
  Grid2X2,
  Hash,
  Images,
  LayoutGrid,
  Minimize2,
  PanelTop,
  RotateCw,
  Scaling,
  Scissors,
  ShieldCheck,
  Signature,
  Stamp,
  Tags,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import type { ToolIconName } from '@/lib/tools';

const ICONS: Record<ToolIconName, LucideIcon> = {
  merge: Combine,
  split: Scissors,
  organize: LayoutGrid,
  'page-numbers': Hash,
  watermark: Stamp,
  'images-to-pdf': Images,
  'pdf-to-images': FileImage,
  compress: Minimize2,
  rotate: RotateCw,
  'extract-pages': FileStack,
  'delete-pages': Trash2,
  crop: Crop,
  sign: Signature,
  'header-footer': PanelTop,
  'clean-pdf': ShieldCheck,
  'pdf-to-text': FileText,
  'pdf-to-word': FileType2,
  'docx-to-pdf': FileText,
  'n-up': Grid2X2,
  metadata: Tags,
  'page-size': Scaling,
};

export function ToolIcon({
  name,
  className,
  strokeWidth = 1.7,
}: {
  name: ToolIconName;
  className?: string;
  strokeWidth?: number;
}) {
  const Icon = ICONS[name];
  return <Icon className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
}
