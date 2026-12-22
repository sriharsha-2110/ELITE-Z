import type { FileCategory } from '@/types';

export interface CategoryMeta {
  id: FileCategory;
  label: string;
  shortLabel: string;
  description: string;
  colorClass: string;
  bgClass: string;
  barColor: string;
}

export const CATEGORY_LIST: CategoryMeta[] = [
  {
    id: 'all',
    label: 'All Files',
    shortLabel: 'All',
    description: 'Every file stored in your eliteZ Drive folder',
    colorClass: 'text-brand-primary',
    bgClass: 'bg-brand-primary/15',
    barColor: '#8B5CF6',
  },
  {
    id: 'images',
    label: 'Images',
    shortLabel: 'Images',
    description: 'Photos, screenshots, and graphics',
    colorClass: 'text-emerald-400',
    bgClass: 'bg-emerald-500/15',
    barColor: '#10B981',
  },
  {
    id: 'documents',
    label: 'Documents',
    shortLabel: 'Docs',
    description: 'Word, Excel, PowerPoint, TXT, CSV and notes',
    colorClass: 'text-sky-400',
    bgClass: 'bg-sky-500/15',
    barColor: '#38BDF8',
  },
  {
    id: 'pdfs',
    label: 'PDFs',
    shortLabel: 'PDFs',
    description: 'Portable Document Format files',
    colorClass: 'text-rose-400',
    bgClass: 'bg-rose-500/15',
    barColor: '#F43F5E',
  },
  {
    id: 'videos',
    label: 'Videos',
    shortLabel: 'Videos',
    description: 'MP4, MOV, MKV, WebM and shared clips',
    colorClass: 'text-indigo-400',
    bgClass: 'bg-indigo-500/15',
    barColor: '#6366F1',
  },
  {
    id: 'audio',
    label: 'Audio',
    shortLabel: 'Audio',
    description: 'MP3, voice notes, WAV, and podcasts',
    colorClass: 'text-amber-400',
    bgClass: 'bg-amber-500/15',
    barColor: '#F59E0B',
  },
  {
    id: 'archives',
    label: 'Archives',
    shortLabel: 'Archives',
    description: 'ZIP, RAR, 7Z, TAR and compressed bundles',
    colorClass: 'text-violet-400',
    bgClass: 'bg-violet-500/15',
    barColor: '#A78BFA',
  },
  {
    id: 'others',
    label: 'Others',
    shortLabel: 'Others',
    description: 'Other file formats and binaries',
    colorClass: 'text-zinc-400',
    bgClass: 'bg-zinc-500/15',
    barColor: '#71717A',
  },
];

export function getCategoryMeta(category: FileCategory): CategoryMeta {
  return CATEGORY_LIST.find((c) => c.id === category) || CATEGORY_LIST[0];
}
