package com.eduflow.content.api;

import com.eduflow.content.domain.MediaResource;
import com.eduflow.content.domain.ResourceKind;
import com.eduflow.content.domain.StorageProvider;

import java.time.Instant;
import java.util.UUID;

public final class MediaResourceDtos {

    private MediaResourceDtos() {
    }

    public record MediaResourceResponse(
            UUID id,
            UUID courseId,
            UUID lessonId,
            UUID uploadedBy,
            String title,
            String originalFilename,
            String contentType,
            ResourceKind resourceKind,
            long sizeBytes,
            StorageProvider storageProvider,
            String downloadUrl,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static MediaResourceResponse from(MediaResource entity) {
            return new MediaResourceResponse(
                    entity.getId(),
                    entity.getCourseId(),
                    entity.getLessonId(),
                    entity.getUploadedBy(),
                    entity.getTitle(),
                    entity.getOriginalFilename(),
                    entity.getContentType(),
                    entity.getResourceKind(),
                    entity.getSizeBytes(),
                    entity.getStorageProvider(),
                    "/api/v1/content/resources/" + entity.getId() + "/download",
                    entity.getCreatedAt(),
                    entity.getUpdatedAt()
            );
        }
    }

    public record MediaDownloadPayload(
            MediaResource resource,
            byte[] content
    ) {
    }
}
