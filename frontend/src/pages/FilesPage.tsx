import { useParams, useSearchParams } from 'react-router-dom';
import { FileManagerSection } from '@/components/FileManagerSection';
import { UploadDropzone } from '@/components/UploadDropzone';
import { useStorage } from '@/hooks/useStorage';
import type { FileCategory } from '@/types';
import { getCategoryMeta } from '@/utils/categories';

const VALID_CATEGORIES = new Set<FileCategory>([
  'all',
  'images',
  'documents',
  'pdfs',
  'videos',
  'audio',
  'archives',
  'others',
]);

export function FilesPage() {
  const { category: paramCategory } = useParams();
  const [searchParams] = useSearchParams();
  const { data: storage } = useStorage();

  const normalized = (paramCategory || 'all').toLowerCase() as FileCategory;
  const category: FileCategory = VALID_CATEGORIES.has(normalized) ? normalized : 'all';
  const meta = getCategoryMeta(category);
  const initialQuery = searchParams.get('q') || '';

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
          {meta.label}
        </h1>
        <p className="mt-1 text-sm text-muted">{meta.description}</p>
      </div>

      <UploadDropzone compact disabled={storage?.isFull} />

      <FileManagerSection
        initialCategory={category}
        externalSearch={initialQuery}
        hideCategoryTabs={category !== 'all'}
      />
    </div>
  );
}
