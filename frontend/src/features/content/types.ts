export type ResourceKind = 'PDF' | 'SLIDES' | 'VIDEO' | 'ARCHIVE' | 'OTHER';

export type StorageProvider = 'S3' | 'LOCAL';

export interface MediaResource {
  id: string;
  courseId: string;
  lessonId: string | null;
  uploadedBy: string;
  title: string;
  originalFilename: string;
  contentType: string;
  resourceKind: ResourceKind;
  sizeBytes: number;
  storageProvider: StorageProvider;
  downloadUrl: string;
  createdAt: string;
  updatedAt: string;
}

export interface UploadMediaResourceOptions {
  lessonId?: string;
  title?: string;
}
