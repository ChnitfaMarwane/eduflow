import { ApiError, apiRequest, getAccessToken } from '../../services/apiClient';
import type { MediaResource, UploadMediaResourceOptions } from './types';

export const MAX_MEDIA_FILE_SIZE_BYTES = 50 * 1024 * 1024;

export const ALLOWED_MEDIA_EXTENSIONS = [
  'pdf',
  'ppt',
  'pptx',
  'mp4',
  'webm',
  'zip',
  'tar',
  'gz',
  'tgz',
  'png',
  'jpg',
  'jpeg',
  'md',
  'txt',
] as const;

export const ALLOWED_MEDIA_ACCEPT = ALLOWED_MEDIA_EXTENSIONS.map((ext) => `.${ext}`).join(',');

export function getMediaResourceDownloadUrl(resourceId: string, download = false): string {
  const query = download ? '?download=true' : '';
  return `/api/v1/content/resources/${encodeURIComponent(resourceId)}/download${query}`;
}

export function listCourseResources(
  courseId: string,
  lessonId?: string
): Promise<MediaResource[]> {
  const params = new URLSearchParams();
  if (lessonId) {
    params.set('lessonId', lessonId);
  }
  const qs = params.toString();
  const path = `/api/v1/content/courses/${encodeURIComponent(courseId)}/resources${qs ? `?${qs}` : ''}`;
  return apiRequest<MediaResource[]>(path);
}

export function uploadCourseResource(
  courseId: string,
  file: File,
  options: UploadMediaResourceOptions = {}
): Promise<MediaResource> {
  const formData = new FormData();
  formData.append('file', file);
  if (options.lessonId) {
    formData.append('lessonId', options.lessonId);
  }
  if (options.title && options.title.trim().length > 0) {
    formData.append('title', options.title.trim());
  }

  return apiRequest<MediaResource>(
    `/api/v1/content/courses/${encodeURIComponent(courseId)}/resources`,
    {
      method: 'POST',
      body: formData,
    }
  );
}

export function deleteMediaResource(resourceId: string): Promise<void> {
  return apiRequest<void>(`/api/v1/content/resources/${encodeURIComponent(resourceId)}`, {
    method: 'DELETE',
  });
}

export async function fetchMediaResourceBlob(
  resourceId: string,
  download = false
): Promise<{ blob: Blob; contentType: string }> {
  const token = getAccessToken();
  const headers = new Headers();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(getMediaResourceDownloadUrl(resourceId, download), {
    method: 'GET',
    headers,
  });

  if (!res.ok) {
    let detail = `Failed to load media resource (${res.status})`;
    let errorCode: string | undefined;
    try {
      const problem = (await res.json()) as { detail?: string; title?: string; errorCode?: string };
      detail = problem.detail || problem.title || detail;
      errorCode = problem.errorCode;
    } catch {
      // ignore non-JSON error responses
    }
    throw new ApiError(res.status, detail, errorCode);
  }

  const blob = await res.blob();
  const contentType = res.headers.get('Content-Type') || blob.type || 'application/octet-stream';
  return { blob, contentType };
}

export async function downloadMediaResourceFile(resource: MediaResource): Promise<void> {
  const { blob } = await fetchMediaResourceBlob(resource.id, true);
  const objectUrl = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = resource.originalFilename || resource.title;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function formatResourceBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}
