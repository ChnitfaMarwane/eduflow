import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Archive,
  Download,
  File as FileIcon,
  FileText,
  Film,
  Loader2,
  Presentation,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { GameButton } from '../../components/ui/GameButton';
import { GameCard } from '../../components/ui/GameCard';
import { useThemeMode } from '../../context/ThemeModeContext';
import {
  ALLOWED_MEDIA_ACCEPT,
  ALLOWED_MEDIA_EXTENSIONS,
  MAX_MEDIA_FILE_SIZE_BYTES,
  deleteMediaResource,
  downloadMediaResourceFile,
  formatResourceBytes,
  listCourseResources,
  uploadCourseResource,
} from './contentApi';
import type { MediaResource, ResourceKind } from './types';

export interface ResourceUploadDropzoneProps {
  courseId: string;
  lessonId?: string;
  onUploaded?: (resource: MediaResource) => void;
  onDeleted?: (resourceId: string) => void;
  className?: string;
}

function ResourceKindIcon({ kind }: { kind: ResourceKind }) {
  switch (kind) {
    case 'PDF':
      return <FileText className="h-4 w-4 text-rose-500" />;
    case 'SLIDES':
      return <Presentation className="h-4 w-4 text-amber-500" />;
    case 'VIDEO':
      return <Film className="h-4 w-4 text-indigo-500" />;
    case 'ARCHIVE':
      return <Archive className="h-4 w-4 text-emerald-600" />;
    default:
      return <FileIcon className="h-4 w-4 text-slate-500" />;
  }
}

export function ResourceUploadDropzone({
  courseId,
  lessonId,
  onUploaded,
  onDeleted,
  className = '',
}: ResourceUploadDropzoneProps) {
  const { t } = useTranslation();
  const { isGameSkin } = useThemeMode();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [resources, setResources] = useState<MediaResource[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [error, setError] = useState<string | null>(null);

  const loadResources = useCallback(async () => {
    if (!courseId) return;
    setLoadingList(true);
    setError(null);
    try {
      const data = await listCourseResources(courseId, lessonId);
      setResources(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('content.loadError', 'Unable to load course resources.')
      );
    } finally {
      setLoadingList(false);
    }
  }, [courseId, lessonId, t]);

  useEffect(() => {
    void loadResources();
  }, [loadResources]);

  const validateFile = useCallback(
    (file: File): string | null => {
      if (file.size <= 0) {
        return t('content.emptyFileError', 'Selected file is empty.');
      }
      if (file.size > MAX_MEDIA_FILE_SIZE_BYTES) {
        return t('content.fileTooLargeError', 'File exceeds the 50 MB maximum size.');
      }
      const dotIdx = file.name.lastIndexOf('.');
      const ext = dotIdx > 0 ? file.name.slice(dotIdx + 1).toLowerCase() : '';
      if (!ALLOWED_MEDIA_EXTENSIONS.includes(ext as (typeof ALLOWED_MEDIA_EXTENSIONS)[number])) {
        return t(
          'content.unsupportedTypeError',
          'Unsupported file format. Allowed: PDF, PPT/PPTX, MP4/WEBM, ZIP/TAR/GZ, PNG/JPG, MD/TXT.'
        );
      }
      return null;
    },
    [t]
  );

  const handleUploadFile = useCallback(
    async (file: File) => {
      const validationError = validateFile(file);
      if (validationError) {
        setError(validationError);
        return;
      }

      setUploading(true);
      setError(null);
      try {
        const created = await uploadCourseResource(courseId, file, {
          lessonId,
          title: customTitle.trim() || undefined,
        });
        setResources((prev) => [created, ...prev]);
        setCustomTitle('');
        onUploaded?.(created);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : t('content.uploadError', 'Failed to upload resource.')
        );
      } finally {
        setUploading(false);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    },
    [courseId, lessonId, customTitle, onUploaded, t, validateFile]
  );

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      void handleUploadFile(file);
    }
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void handleUploadFile(file);
    }
  };

  const handleDelete = async (resourceId: string) => {
    setDeletingId(resourceId);
    setError(null);
    try {
      await deleteMediaResource(resourceId);
      setResources((prev) => prev.filter((item) => item.id !== resourceId));
      onDeleted?.(resourceId);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('content.deleteError', 'Failed to delete resource.')
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleDownload = async (resource: MediaResource) => {
    setDownloadingId(resource.id);
    setError(null);
    try {
      await downloadMediaResourceFile(resource);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('content.downloadError', 'Failed to download resource.')
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const dropzoneSurface = isGameSkin
    ? isDragging
      ? 'border-2 border-dashed border-sky-500 bg-sky-50/90 rounded-2xl'
      : 'border-2 border-dashed border-sky-300 bg-amber-50/40 hover:bg-sky-50/60 rounded-2xl'
    : isDragging
      ? 'border-2 border-dashed border-[#0056D2] bg-blue-50/60 rounded-xl'
      : 'border-2 border-dashed border-slate-300 bg-slate-50/70 hover:bg-slate-100/70 rounded-xl';

  const inputSurface = isGameSkin
    ? 'w-full rounded-xl border-2 border-sky-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-sky-400 focus:outline-none'
    : 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#0056D2] focus:outline-none';

  return (
    <GameCard variant="command" className={`p-5 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <h3
            className={
              isGameSkin
                ? 'font-display text-lg font-bold text-slate-900'
                : 'text-base font-semibold text-slate-900'
            }
          >
            {t('content.uploadSectionTitle', 'Course & Lesson Resources')}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {t(
              'content.uploadHint',
              'PDF, PPT/PPTX, MP4/WEBM, ZIP/TAR/GZ, PNG/JPG, MD/TXT (max 50 MB)'
            )}
          </p>
        </div>
        <span
          className={
            isGameSkin
              ? 'inline-flex items-center rounded-full bg-indigo-100 px-3 py-1 text-xs font-bold text-indigo-700'
              : 'inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700'
          }
        >
          {t('content.resourceCount', '{{count}} resources', { count: resources.length })}
        </span>
      </div>

      <div className="mb-3">
        <label className="block text-xs font-medium text-slate-600 mb-1">
          {t('content.titleOptionalLabel', 'Resource title (optional)')}
        </label>
        <input
          type="text"
          value={customTitle}
          onChange={(e) => setCustomTitle(e.target.value)}
          placeholder={t('content.titlePlaceholder', 'e.g. Week 3 Lecture Slides')}
          className={inputSurface}
          disabled={uploading}
        />
      </div>

      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`p-6 text-center transition-colors cursor-pointer ${dropzoneSurface}`}
        onClick={() => !uploading && fileInputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !uploading) {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={ALLOWED_MEDIA_ACCEPT}
          onChange={handleFileChange}
          className="hidden"
          disabled={uploading}
        />
        <div className="flex flex-col items-center gap-2">
          {uploading ? (
            <Loader2 className="h-8 w-8 animate-spin text-sky-600" />
          ) : (
            <UploadCloud className="h-8 w-8 text-sky-600" />
          )}
          <p className="text-sm font-semibold text-slate-800">
            {uploading
              ? t('content.uploading', 'Uploading resource...')
              : t('content.dropzonePrompt', 'Drag & drop a file here, or click to browse')}
          </p>
          <GameButton
            type="button"
            variant="nav"
            size="sm"
            disabled={uploading}
            onClick={(e) => {
              e.stopPropagation();
              fileInputRef.current?.click();
            }}
          >
            {t('content.chooseFile', 'Choose File')}
          </GameButton>
        </div>
      </div>

      {error && (
        <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      <div className="mt-5">
        {loadingList ? (
          <div className="flex items-center justify-center gap-2 py-6 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{t('content.loadingResources', 'Loading resources...')}</span>
          </div>
        ) : resources.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-500">
            {t('content.noResourcesYet', 'No resources uploaded yet.')}
          </p>
        ) : (
          <ul className="space-y-2.5">
            {resources.map((resource) => (
              <li
                key={resource.id}
                className={
                  isGameSkin
                    ? 'flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-sky-100 bg-white px-3.5 py-2.5 shadow-sm'
                    : 'flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5'
                }
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100">
                    <ResourceKindIcon kind={resource.resourceKind} />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {resource.title}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {resource.originalFilename} · {formatResourceBytes(resource.sizeBytes)} ·{' '}
                      <span className="font-medium uppercase">{resource.resourceKind}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <GameButton
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={downloadingId === resource.id}
                    onClick={() => void handleDownload(resource)}
                  >
                    {downloadingId === resource.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    <span>{t('content.download', 'Download')}</span>
                  </GameButton>

                  <GameButton
                    type="button"
                    variant="danger"
                    size="sm"
                    disabled={deletingId === resource.id}
                    onClick={() => void handleDelete(resource.id)}
                  >
                    {deletingId === resource.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                    <span>{t('content.delete', 'Delete')}</span>
                  </GameButton>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </GameCard>
  );
}
