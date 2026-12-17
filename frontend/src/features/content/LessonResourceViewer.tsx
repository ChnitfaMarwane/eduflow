import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Archive,
  Download,
  Eye,
  File as FileIcon,
  FileText,
  Film,
  Loader2,
  Presentation,
  X,
} from 'lucide-react';
import { GameButton } from '../../components/ui/GameButton';
import { GameCard } from '../../components/ui/GameCard';
import { useThemeMode } from '../../context/ThemeModeContext';
import {
  downloadMediaResourceFile,
  fetchMediaResourceBlob,
  formatResourceBytes,
  listCourseResources,
} from './contentApi';
import type { MediaResource, ResourceKind } from './types';

export interface LessonResourceViewerProps {
  courseId: string;
  lessonId?: string;
  className?: string;
}

function ResourceIcon({ kind }: { kind: ResourceKind }) {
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

function isPreviewable(resource: MediaResource): boolean {
  if (resource.resourceKind === 'PDF' || resource.resourceKind === 'VIDEO') {
    return true;
  }
  return resource.contentType.startsWith('image/');
}

export function LessonResourceViewer({
  courseId,
  lessonId,
  className = '',
}: LessonResourceViewerProps) {
  const { t } = useTranslation();
  const { isGameSkin } = useThemeMode();

  const [resources, setResources] = useState<MediaResource[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeResource, setActiveResource] = useState<MediaResource | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const revokePreviewUrl = useCallback((url: string | null) => {
    if (url) {
      URL.revokeObjectURL(url);
    }
  }, []);

  useEffect(() => {
    return () => {
      revokePreviewUrl(previewUrl);
    };
  }, [previewUrl, revokePreviewUrl]);

  useEffect(() => {
    if (!courseId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setActiveResource(null);
    setPreviewUrl((prev) => {
      revokePreviewUrl(prev);
      return null;
    });

    listCourseResources(courseId, lessonId)
      .then((data) => {
        if (!cancelled) {
          setResources(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : t('content.loadError', 'Unable to load course resources.')
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [courseId, lessonId, revokePreviewUrl, t]);

  const handleOpenPreview = async (resource: MediaResource) => {
    if (activeResource?.id === resource.id && previewUrl) {
      setActiveResource(null);
      setPreviewUrl((prev) => {
        revokePreviewUrl(prev);
        return null;
      });
      return;
    }

    setActiveResource(resource);
    setLoadingPreview(true);
    setError(null);
    try {
      const { blob } = await fetchMediaResourceBlob(resource.id, false);
      const nextUrl = URL.createObjectURL(blob);
      setPreviewUrl((prev) => {
        revokePreviewUrl(prev);
        return nextUrl;
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('content.previewError', 'Unable to preview this resource.')
      );
      setActiveResource(null);
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleClosePreview = () => {
    setActiveResource(null);
    setPreviewUrl((prev) => {
      revokePreviewUrl(prev);
      return null;
    });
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

  return (
    <GameCard variant="parchment" className={`p-5 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h3
          className={
            isGameSkin
              ? 'font-display text-lg font-bold text-slate-900'
              : 'text-base font-semibold text-slate-900'
          }
        >
          {t('content.viewerTitle', 'Attached Learning Resources')}
        </h3>
        <span
          className={
            isGameSkin
              ? 'inline-flex items-center rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800'
              : 'inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700'
          }
        >
          {t('content.resourceCount', '{{count}} resources', { count: resources.length })}
        </span>
      </div>

      {error && (
        <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-6 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{t('content.loadingResources', 'Loading resources...')}</span>
        </div>
      ) : resources.length === 0 ? (
        <p className="py-4 text-center text-sm text-slate-500">
          {t('content.noLessonResources', 'No resources attached to this section yet.')}
        </p>
      ) : (
        <div className="space-y-3">
          <ul className="space-y-2.5">
            {resources.map((resource) => {
              const canPreview = isPreviewable(resource);
              const isSelected = activeResource?.id === resource.id;

              return (
                <li
                  key={resource.id}
                  className={
                    isGameSkin
                      ? `flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 px-3.5 py-2.5 transition-colors ${
                          isSelected
                            ? 'border-sky-400 bg-sky-50/70'
                            : 'border-amber-100 bg-white hover:border-sky-200'
                        }`
                      : `flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 transition-colors ${
                          isSelected
                            ? 'border-[#0056D2] bg-blue-50/40'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`
                  }
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100">
                      <ResourceIcon kind={resource.resourceKind} />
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
                    {canPreview && (
                      <GameButton
                        type="button"
                        variant={isSelected ? 'reward' : 'nav'}
                        size="sm"
                        onClick={() => void handleOpenPreview(resource)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>
                          {isSelected
                            ? t('content.hidePreview', 'Hide Preview')
                            : t('content.preview', 'Preview')}
                        </span>
                      </GameButton>
                    )}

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
                  </div>
                </li>
              );
            })}
          </ul>

          {activeResource && (
            <div
              className={
                isGameSkin
                  ? 'mt-4 overflow-hidden rounded-2xl border-2 border-sky-200 bg-white shadow-sm'
                  : 'mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white'
              }
            >
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <ResourceIcon kind={activeResource.resourceKind} />
                  <span className="truncate text-sm font-semibold text-slate-800">
                    {activeResource.title}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleClosePreview}
                  aria-label={t('content.closePreview', 'Close preview')}
                  className="rounded-lg p-1 text-slate-500 hover:bg-slate-200/70 hover:text-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="p-3 bg-slate-950/5">
                {loadingPreview ? (
                  <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-600">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <span>{t('content.loadingPreview', 'Loading preview...')}</span>
                  </div>
                ) : previewUrl && activeResource.resourceKind === 'PDF' ? (
                  <iframe
                    src={previewUrl}
                    title={activeResource.title}
                    className="h-[520px] w-full rounded-lg border border-slate-200 bg-white"
                  />
                ) : previewUrl && activeResource.resourceKind === 'VIDEO' ? (
                  <video
                    controls
                    src={previewUrl}
                    className="max-h-[480px] w-full rounded-lg bg-black"
                  >
                    {t(
                      'content.videoUnsupported',
                      'Your browser does not support embedded video playback.'
                    )}
                  </video>
                ) : previewUrl && activeResource.contentType.startsWith('image/') ? (
                  <img
                    src={previewUrl}
                    alt={activeResource.title}
                    className="mx-auto max-h-[480px] rounded-lg object-contain"
                  />
                ) : null}
              </div>
            </div>
          )}
        </div>
      )}
    </GameCard>
  );
}
