import {
  FileArchive,
  FileAudio,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileVideo,
  File,
  Presentation,
} from 'lucide-react';
import type { FileCategory } from '@/types';
import { cn } from '@/utils/cn';

interface FileIconProps {
  category: Exclude<FileCategory, 'all'>;
  extension?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_WRAPPER = {
  sm: 'h-9 w-9 rounded-lg',
  md: 'h-10 w-10 rounded-xl',
  lg: 'h-14 w-14 rounded-2xl',
};

const ICON_SIZE = {
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-7 w-7',
};

export function FileIcon({ category, extension = '', size = 'md', className }: FileIconProps) {
  const ext = extension.toLowerCase();
  let Icon = File;
  let colorClasses = 'bg-zinc-500/15 text-zinc-400';

  if (category === 'images') {
    Icon = FileImage;
    colorClasses = 'bg-emerald-500/15 text-emerald-400';
  } else if (category === 'pdfs') {
    Icon = FileText;
    colorClasses = 'bg-rose-500/15 text-rose-400';
  } else if (category === 'videos') {
    Icon = FileVideo;
    colorClasses = 'bg-indigo-500/15 text-indigo-400';
  } else if (category === 'audio') {
    Icon = FileAudio;
    colorClasses = 'bg-amber-500/15 text-amber-400';
  } else if (category === 'archives') {
    Icon = FileArchive;
    colorClasses = 'bg-violet-500/15 text-violet-400';
  } else if (category === 'documents') {
    if (['xls', 'xlsx', 'csv', 'ods', 'tsv'].includes(ext)) {
      Icon = FileSpreadsheet;
      colorClasses = 'bg-teal-500/15 text-teal-400';
    } else if (['ppt', 'pptx', 'odp'].includes(ext)) {
      Icon = Presentation;
      colorClasses = 'bg-orange-500/15 text-orange-400';
    } else if (['json', 'xml', 'yaml', 'yml', 'md'].includes(ext)) {
      Icon = FileCode2;
      colorClasses = 'bg-sky-500/15 text-sky-400';
    } else {
      Icon = FileText;
      colorClasses = 'bg-sky-500/15 text-sky-400';
    }
  }

  return (
    <div
      className={cn(
        'inline-flex shrink-0 items-center justify-center',
        SIZE_WRAPPER[size],
        colorClasses,
        className
      )}
    >
      <Icon className={ICON_SIZE[size]} />
    </div>
  );
}
