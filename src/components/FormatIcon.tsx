import {
  FileCode2,
  FileSpreadsheet,
  FileText,
  Film,
  Globe,
  Headphones,
  Image as ImageIcon,
} from 'lucide-react';
import { MaterialExtension, MaterialFormat } from '../types/portal';

interface FormatIconProps {
  format: MaterialFormat;
  extension: MaterialExtension;
  className?: string;
}

export function FormatIcon({ format, extension, className = 'w-5 h-5' }: FormatIconProps) {
  if (format === 'html') return <FileCode2 className={className} aria-hidden="true" />;
  if (format === 'audio') return <Headphones className={className} aria-hidden="true" />;
  if (format === 'video') return <Film className={className} aria-hidden="true" />;
  if (format === 'image') return <ImageIcon className={className} aria-hidden="true" />;
  if (format === 'link') return <Globe className={className} aria-hidden="true" />;
  if (extension === 'xlsx') return <FileSpreadsheet className={className} aria-hidden="true" />;
  return <FileText className={className} aria-hidden="true" />;
}

export function getFormatAccentClasses(format: MaterialFormat): string {
  switch (format) {
    case 'html':
      return 'bg-[#FCE4E4] text-[#6B1D26]';
    case 'pdf':
      return 'bg-[#FEE2E2] text-[#B81D24]';
    case 'audio':
      return 'bg-[#FEF3C7] text-[#92400E]';
    case 'video':
      return 'bg-[#E0E7FF] text-[#3730A3]';
    case 'image':
      return 'bg-[#E0F2FE] text-[#0369A1]';
    case 'link':
      return 'bg-[#DCFCE7] text-[#166534]';
    case 'document':
    default:
      return 'bg-[#F3E8FF] text-[#6B21A8]';
  }
}

export function getExtensionLabel(extension: MaterialExtension): string {
  if (extension === 'url') return 'URL';
  return `.${extension.toUpperCase()}`;
}
