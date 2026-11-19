import {
  Combine,
  FileImage,
  Hash,
  Images,
  LayoutGrid,
  Minimize2,
  Scissors,
  Stamp,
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
