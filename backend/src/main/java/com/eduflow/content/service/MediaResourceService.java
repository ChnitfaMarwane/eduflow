package com.eduflow.content.service;

import com.eduflow.auth.domain.Role;
import com.eduflow.auth.security.AuthenticatedUser;
import com.eduflow.common.error.ApiException;
import com.eduflow.common.error.ResourceNotFoundException;
import com.eduflow.content.api.MediaResourceDtos.MediaDownloadPayload;
import com.eduflow.content.api.MediaResourceDtos.MediaResourceResponse;
import com.eduflow.content.domain.MediaResource;
import com.eduflow.content.domain.ResourceKind;
import com.eduflow.content.repository.MediaResourceRepository;
import com.eduflow.content.storage.StorageService;
import com.eduflow.content.storage.StorageService.StoredObject;
import com.eduflow.curriculum.domain.CourseModule;
import com.eduflow.curriculum.domain.Enrollment;
import com.eduflow.curriculum.domain.EnrollmentStatus;
import com.eduflow.curriculum.domain.Lesson;
import com.eduflow.curriculum.repository.CourseModuleRepository;
import com.eduflow.curriculum.repository.CourseRepository;
import com.eduflow.curriculum.repository.EnrollmentRepository;
import com.eduflow.curriculum.repository.LessonRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class MediaResourceService {

    public static final long MAX_FILE_SIZE_BYTES = 50L * 1024L * 1024L;

    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(
            "pdf", "ppt", "pptx", "mp4", "webm", "zip", "tar", "gz", "tgz", "png", "jpg", "jpeg", "md", "txt"
    );

    private static final Map<String, String> DEFAULT_CONTENT_TYPES = Map.ofEntries(
            Map.entry("pdf", "application/pdf"),
            Map.entry("ppt", "application/vnd.ms-powerpoint"),
            Map.entry("pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation"),
            Map.entry("mp4", "video/mp4"),
            Map.entry("webm", "video/webm"),
            Map.entry("zip", "application/zip"),
            Map.entry("tar", "application/x-tar"),
            Map.entry("gz", "application/gzip"),
            Map.entry("tgz", "application/gzip"),
            Map.entry("png", "image/png"),
            Map.entry("jpg", "image/jpeg"),
            Map.entry("jpeg", "image/jpeg"),
            Map.entry("md", "text/markdown"),
            Map.entry("txt", "text/plain")
    );

    private final MediaResourceRepository mediaResourceRepository;
    private final CourseRepository courseRepository;
    private final CourseModuleRepository courseModuleRepository;
    private final LessonRepository lessonRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final StorageService storageService;

    public MediaResourceService(
            MediaResourceRepository mediaResourceRepository,
            CourseRepository courseRepository,
            CourseModuleRepository courseModuleRepository,
            LessonRepository lessonRepository,
            EnrollmentRepository enrollmentRepository,
            StorageService storageService
    ) {
        this.mediaResourceRepository = mediaResourceRepository;
        this.courseRepository = courseRepository;
        this.courseModuleRepository = courseModuleRepository;
        this.lessonRepository = lessonRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.storageService = storageService;
    }

    @Transactional
    public MediaResourceResponse uploadResource(
            AuthenticatedUser actor,
            UUID courseId,
            UUID lessonId,
            String title,
            MultipartFile file
    ) {
        requireAuthorRole(actor);

        courseRepository.findByIdAndEstablishmentId(courseId, actor.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Course", courseId));

        if (lessonId != null) {
            verifyLessonBelongsToCourse(actor.establishmentId(), courseId, lessonId);
        }

        if (file == null || file.isEmpty() || file.getSize() <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "EMPTY_FILE", "Uploaded file must not be empty.");
        }

        if (file.getSize() > MAX_FILE_SIZE_BYTES) {
            throw new ApiException(
                    HttpStatus.PAYLOAD_TOO_LARGE,
                    "FILE_TOO_LARGE",
                    "File exceeds maximum allowed size of 50 MB."
            );
        }

        String originalFilename = sanitizeOriginalFilename(file.getOriginalFilename());
        String extension = extractExtension(originalFilename);
        if (extension == null || !ALLOWED_EXTENSIONS.contains(extension)) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "UNSUPPORTED_FILE_TYPE",
                    "Unsupported file type. Allowed formats: PDF, PPT/PPTX, MP4/WEBM, ZIP/TAR/GZ, PNG/JPG, MD/TXT."
            );
        }

        byte[] content = readFileBytes(file);
        if (content.length == 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "EMPTY_FILE", "Uploaded file must not be empty.");
        }
        if (content.length > MAX_FILE_SIZE_BYTES) {
            throw new ApiException(
                    HttpStatus.PAYLOAD_TOO_LARGE,
                    "FILE_TOO_LARGE",
                    "File exceeds maximum allowed size of 50 MB."
            );
        }

        ResourceKind resourceKind = classifyKind(extension);
        String contentType = resolveContentType(file.getContentType(), extension);
        String resolvedTitle = resolveTitle(title, originalFilename);
        String bucket = storageService.resolveBucket(resourceKind);
        String storageKey = buildStorageKey(actor.establishmentId(), courseId, originalFilename);

        StoredObject stored = storageService.upload(bucket, storageKey, content, contentType);

        MediaResource entity = new MediaResource();
        entity.setEstablishmentId(actor.establishmentId());
        entity.setCourseId(courseId);
        entity.setLessonId(lessonId);
        entity.setUploadedBy(actor.userId());
        entity.setTitle(resolvedTitle);
        entity.setOriginalFilename(originalFilename);
        entity.setContentType(contentType);
        entity.setResourceKind(resourceKind);
        entity.setSizeBytes(content.length);
        entity.setStorageBucket(stored.bucket());
        entity.setStorageKey(stored.key());
        entity.setStorageProvider(stored.provider());

        MediaResource saved = mediaResourceRepository.save(entity);
        return MediaResourceResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<MediaResourceResponse> listCourseResources(
            AuthenticatedUser actor,
            UUID courseId,
            UUID lessonId
    ) {
        courseRepository.findByIdAndEstablishmentId(courseId, actor.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Course", courseId));

        verifyCourseReadAccess(actor, courseId);

        List<MediaResource> resources = lessonId != null
                ? mediaResourceRepository.findAllByEstablishmentIdAndCourseIdAndLessonIdOrderByCreatedAtDesc(
                        actor.establishmentId(), courseId, lessonId)
                : mediaResourceRepository.findAllByEstablishmentIdAndCourseIdOrderByCreatedAtDesc(
                        actor.establishmentId(), courseId);

        return resources.stream()
                .map(MediaResourceResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public MediaDownloadPayload downloadResource(AuthenticatedUser actor, UUID resourceId) {
        MediaResource resource = mediaResourceRepository.findByIdAndEstablishmentId(resourceId, actor.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("MediaResource", resourceId));

        verifyCourseReadAccess(actor, resource.getCourseId());

        byte[] content = storageService.download(
                resource.getStorageBucket(),
                resource.getStorageKey(),
                resource.getStorageProvider()
        );
        return new MediaDownloadPayload(resource, content);
    }

    @Transactional
    public void deleteResource(AuthenticatedUser actor, UUID resourceId) {
        requireAuthorRole(actor);

        MediaResource resource = mediaResourceRepository.findByIdAndEstablishmentId(resourceId, actor.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("MediaResource", resourceId));

        storageService.delete(
                resource.getStorageBucket(),
                resource.getStorageKey(),
                resource.getStorageProvider()
        );
        mediaResourceRepository.delete(resource);
    }

    private void requireAuthorRole(AuthenticatedUser actor) {
        if (!actor.canAuthorCurriculum()) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "FORBIDDEN",
                    "Only instructors, pedagogical managers, and admins can manage course media resources."
            );
        }
    }

    private void verifyCourseReadAccess(AuthenticatedUser actor, UUID courseId) {
        if (isStaffRole(actor.role())) {
            return;
        }
        Enrollment enrollment = enrollmentRepository.findByLearnerIdAndCourseId(actor.userId(), courseId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.FORBIDDEN,
                        "ENROLLMENT_REQUIRED",
                        "You must be enrolled in this course to access its resources."
                ));
        if (enrollment.getStatus() != EnrollmentStatus.ACTIVE
                && enrollment.getStatus() != EnrollmentStatus.COMPLETED) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "ENROLLMENT_INACTIVE",
                    "Your enrollment in this course is not active."
            );
        }
    }

    private void verifyLessonBelongsToCourse(UUID establishmentId, UUID courseId, UUID lessonId) {
        Lesson lesson = lessonRepository.findByIdAndEstablishmentId(lessonId, establishmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Lesson", lessonId));
        CourseModule module = courseModuleRepository.findByIdAndEstablishmentId(lesson.getModuleId(), establishmentId)
                .orElseThrow(() -> new ResourceNotFoundException("CourseModule", lesson.getModuleId()));
        if (!courseId.equals(module.getCourseId())) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "LESSON_COURSE_MISMATCH",
                    "The specified lesson does not belong to the target course."
            );
        }
    }

    private static boolean isStaffRole(Role role) {
        return role == Role.INSTRUCTOR
                || role == Role.PEDAGOGICAL_MANAGER
                || role == Role.ADMIN
                || role == Role.PROCTOR;
    }

    private static byte[] readFileBytes(MultipartFile file) {
        try {
            return file.getBytes();
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "FILE_READ_ERROR", "Unable to read uploaded file.");
        }
    }

    private static String sanitizeOriginalFilename(String raw) {
        if (raw == null || raw.isBlank()) {
            return "resource";
        }
        String normalized = raw.replace('\\', '/');
        int lastSlash = normalized.lastIndexOf('/');
        String baseName = lastSlash >= 0 ? normalized.substring(lastSlash + 1) : normalized;
        String cleaned = baseName.trim().replaceAll("[\\r\\n\\t]", "");
        if (cleaned.length() > 255) {
            cleaned = cleaned.substring(cleaned.length() - 255);
        }
        return cleaned.isBlank() ? "resource" : cleaned;
    }

    private static String extractExtension(String filename) {
        int dot = filename.lastIndexOf('.');
        if (dot <= 0 || dot == filename.length() - 1) {
            return null;
        }
        return filename.substring(dot + 1).toLowerCase(Locale.ROOT);
    }

    private static ResourceKind classifyKind(String extension) {
        return switch (extension) {
            case "pdf" -> ResourceKind.PDF;
            case "ppt", "pptx" -> ResourceKind.SLIDES;
            case "mp4", "webm" -> ResourceKind.VIDEO;
            case "zip", "tar", "gz", "tgz" -> ResourceKind.ARCHIVE;
            default -> ResourceKind.OTHER;
        };
    }

    private static String resolveContentType(String providedContentType, String extension) {
        if (providedContentType != null
                && !providedContentType.isBlank()
                && !"application/octet-stream".equalsIgnoreCase(providedContentType.trim())) {
            String trimmed = providedContentType.trim();
            return trimmed.length() > 128 ? trimmed.substring(0, 128) : trimmed;
        }
        return DEFAULT_CONTENT_TYPES.getOrDefault(extension, "application/octet-stream");
    }

    private static String resolveTitle(String providedTitle, String originalFilename) {
        if (providedTitle != null && !providedTitle.isBlank()) {
            String trimmed = providedTitle.trim();
            return trimmed.length() > 255 ? trimmed.substring(0, 255) : trimmed;
        }
        int dot = originalFilename.lastIndexOf('.');
        String fallback = dot > 0 ? originalFilename.substring(0, dot) : originalFilename;
        return fallback.length() > 255 ? fallback.substring(0, 255) : fallback;
    }

    private static String buildStorageKey(UUID establishmentId, UUID courseId, String originalFilename) {
        String safeFile = originalFilename.replaceAll("[^a-zA-Z0-9._-]", "_");
        return "est/" + establishmentId + "/courses/" + courseId + "/" + UUID.randomUUID() + "_" + safeFile;
    }
}
