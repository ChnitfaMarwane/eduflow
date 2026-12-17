package com.eduflow.content.service;

import com.eduflow.auth.domain.Role;
import com.eduflow.auth.security.AuthenticatedUser;
import com.eduflow.common.error.ApiException;
import com.eduflow.common.model.BaseEntity;
import com.eduflow.content.api.MediaResourceDtos.MediaDownloadPayload;
import com.eduflow.content.api.MediaResourceDtos.MediaResourceResponse;
import com.eduflow.content.domain.MediaResource;
import com.eduflow.content.domain.ResourceKind;
import com.eduflow.content.domain.StorageProvider;
import com.eduflow.content.repository.MediaResourceRepository;
import com.eduflow.content.storage.SeaweedFsStorageService;
import com.eduflow.curriculum.domain.Course;
import com.eduflow.curriculum.domain.CourseModule;
import com.eduflow.curriculum.domain.Enrollment;
import com.eduflow.curriculum.domain.EnrollmentStatus;
import com.eduflow.curriculum.domain.Lesson;
import com.eduflow.curriculum.repository.CourseModuleRepository;
import com.eduflow.curriculum.repository.CourseRepository;
import com.eduflow.curriculum.repository.EnrollmentRepository;
import com.eduflow.curriculum.repository.LessonRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MediaResourceServiceTest {

    @Mock private MediaResourceRepository mediaResourceRepository;
    @Mock private CourseRepository courseRepository;
    @Mock private CourseModuleRepository courseModuleRepository;
    @Mock private LessonRepository lessonRepository;
    @Mock private EnrollmentRepository enrollmentRepository;

    @TempDir
    Path tempDir;

    private SeaweedFsStorageService storageService;
    private MediaResourceService mediaResourceService;

    private final UUID estId = UUID.randomUUID();
    private final UUID courseId = UUID.randomUUID();
    private final UUID moduleId = UUID.randomUUID();
    private final UUID lessonId = UUID.randomUUID();
    private final UUID instructorId = UUID.randomUUID();
    private final UUID learnerId = UUID.randomUUID();

    private AuthenticatedUser instructor;
    private AuthenticatedUser learner;

    @BeforeEach
    void setUp() {
        storageService = new SeaweedFsStorageService(
                null,
                "eduflow-media",
                "eduflow-documents",
                true,
                tempDir
        );
        mediaResourceService = new MediaResourceService(
                mediaResourceRepository,
                courseRepository,
                courseModuleRepository,
                lessonRepository,
                enrollmentRepository,
                storageService
        );
        instructor = new AuthenticatedUser(instructorId, estId, "prof@eduflow.dev", "Prof. Nadia", Role.INSTRUCTOR);
        learner = new AuthenticatedUser(learnerId, estId, "student@eduflow.dev", "Amine", Role.LEARNER);
    }

    @Test
    @DisplayName("Rejects empty file, oversized file (>50MB), and disallowed file extensions")
    void validatesFileConstraints() {
        when(courseRepository.findByIdAndEstablishmentId(courseId, estId)).thenReturn(Optional.of(makeCourse()));

        MockMultipartFile emptyFile = new MockMultipartFile("file", "notes.pdf", "application/pdf", new byte[0]);
        assertThatThrownBy(() -> mediaResourceService.uploadResource(instructor, courseId, null, "Notes", emptyFile))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> {
                    ApiException api = (ApiException) ex;
                    assertThat(api.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    assertThat(api.getErrorCode()).isEqualTo("EMPTY_FILE");
                });

        MockMultipartFile invalidExt = new MockMultipartFile(
                "file",
                "malware.exe",
                "application/octet-stream",
                "MZ-binary".getBytes(StandardCharsets.UTF_8)
        );
        assertThatThrownBy(() -> mediaResourceService.uploadResource(instructor, courseId, null, "Bad", invalidExt))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> {
                    ApiException api = (ApiException) ex;
                    assertThat(api.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    assertThat(api.getErrorCode()).isEqualTo("UNSUPPORTED_FILE_TYPE");
                });

        MultipartFile oversized = mock(MultipartFile.class);
        when(oversized.isEmpty()).thenReturn(false);
        when(oversized.getSize()).thenReturn(MediaResourceService.MAX_FILE_SIZE_BYTES + 1L);
        assertThatThrownBy(() -> mediaResourceService.uploadResource(instructor, courseId, null, "Huge", oversized))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> {
                    ApiException api = (ApiException) ex;
                    assertThat(api.getStatus()).isEqualTo(HttpStatus.PAYLOAD_TOO_LARGE);
                    assertThat(api.getErrorCode()).isEqualTo("FILE_TOO_LARGE");
                });
    }

    @Test
    @DisplayName("Uploads, downloads, and deletes a PDF resource via local fallback storage")
    void uploadDownloadAndDeleteLifecycle() {
        Course course = makeCourse();
        CourseModule module = new CourseModule();
        setEntityId(module, moduleId);
        module.setEstablishmentId(estId);
        module.setCourseId(courseId);

        Lesson lesson = new Lesson();
        setEntityId(lesson, lessonId);
        lesson.setEstablishmentId(estId);
        lesson.setModuleId(moduleId);

        when(courseRepository.findByIdAndEstablishmentId(courseId, estId)).thenReturn(Optional.of(course));
        when(lessonRepository.findByIdAndEstablishmentId(lessonId, estId)).thenReturn(Optional.of(lesson));
        when(courseModuleRepository.findByIdAndEstablishmentId(moduleId, estId)).thenReturn(Optional.of(module));

        final MediaResource[] savedHolder = new MediaResource[1];
        UUID resourceId = UUID.randomUUID();
        when(mediaResourceRepository.save(any(MediaResource.class))).thenAnswer(inv -> {
            MediaResource entity = inv.getArgument(0);
            setEntityId(entity, resourceId);
            savedHolder[0] = entity;
            return entity;
        });

        byte[] pdfBytes = "%PDF-1.4 chapter 1 notes".getBytes(StandardCharsets.UTF_8);
        MockMultipartFile file = new MockMultipartFile("file", "chapter1.pdf", "application/pdf", pdfBytes);

        MediaResourceResponse uploaded = mediaResourceService.uploadResource(
                instructor, courseId, lessonId, "Chapter 1 Notes", file
        );

        assertThat(uploaded.id()).isEqualTo(resourceId);
        assertThat(uploaded.title()).isEqualTo("Chapter 1 Notes");
        assertThat(uploaded.resourceKind()).isEqualTo(ResourceKind.PDF);
        assertThat(uploaded.storageProvider()).isEqualTo(StorageProvider.LOCAL);
        assertThat(uploaded.sizeBytes()).isEqualTo(pdfBytes.length);
        assertThat(uploaded.lessonId()).isEqualTo(lessonId);

        when(mediaResourceRepository.findByIdAndEstablishmentId(resourceId, estId))
                .thenReturn(Optional.of(savedHolder[0]));
        Enrollment activeEnrollment = makeEnrollment(EnrollmentStatus.ACTIVE);
        when(enrollmentRepository.findByLearnerIdAndCourseId(learnerId, courseId))
                .thenReturn(Optional.of(activeEnrollment));

        MediaDownloadPayload downloaded = mediaResourceService.downloadResource(learner, resourceId);
        assertThat(downloaded.content()).isEqualTo(pdfBytes);
        assertThat(downloaded.resource().getOriginalFilename()).isEqualTo("chapter1.pdf");

        mediaResourceService.deleteResource(instructor, resourceId);
        verify(mediaResourceRepository).delete(savedHolder[0]);
    }

    @Test
    @DisplayName("Enforces RBAC for learners on upload, delete, list, and download")
    void enforcesRbacRules() {
        MockMultipartFile file = new MockMultipartFile("file", "deck.pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation", new byte[]{1, 2, 3});

        // Learner cannot upload
        assertThatThrownBy(() -> mediaResourceService.uploadResource(learner, courseId, null, "Deck", file))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getStatus()).isEqualTo(HttpStatus.FORBIDDEN));

        // Learner cannot delete
        UUID resourceId = UUID.randomUUID();
        assertThatThrownBy(() -> mediaResourceService.deleteResource(learner, resourceId))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getStatus()).isEqualTo(HttpStatus.FORBIDDEN));

        // Unenrolled learner cannot list resources
        when(courseRepository.findByIdAndEstablishmentId(courseId, estId)).thenReturn(Optional.of(makeCourse()));
        when(enrollmentRepository.findByLearnerIdAndCourseId(learnerId, courseId)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> mediaResourceService.listCourseResources(learner, courseId, null))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getStatus()).isEqualTo(HttpStatus.FORBIDDEN));

        // Dropped learner cannot list resources
        when(enrollmentRepository.findByLearnerIdAndCourseId(learnerId, courseId))
                .thenReturn(Optional.of(makeEnrollment(EnrollmentStatus.DROPPED)));
        assertThatThrownBy(() -> mediaResourceService.listCourseResources(learner, courseId, null))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getStatus()).isEqualTo(HttpStatus.FORBIDDEN));

        // Active enrolled learner can list resources
        when(enrollmentRepository.findByLearnerIdAndCourseId(learnerId, courseId))
                .thenReturn(Optional.of(makeEnrollment(EnrollmentStatus.ACTIVE)));
        when(mediaResourceRepository.findAllByEstablishmentIdAndCourseIdOrderByCreatedAtDesc(estId, courseId))
                .thenReturn(List.of());
        assertThat(mediaResourceService.listCourseResources(learner, courseId, null)).isEmpty();
    }

    private Course makeCourse() {
        Course course = new Course();
        setEntityId(course, courseId);
        course.setEstablishmentId(estId);
        course.setCode("CS101");
        course.setTitle("Intro to CS");
        return course;
    }

    private Enrollment makeEnrollment(EnrollmentStatus status) {
        Enrollment enrollment = new Enrollment();
        enrollment.setEstablishmentId(estId);
        enrollment.setCourseId(courseId);
        enrollment.setLearnerId(learnerId);
        enrollment.setStatus(status);
        return enrollment;
    }

    private static void setEntityId(Object entity, UUID id) {
        try {
            var field = BaseEntity.class.getDeclaredField("id");
            field.setAccessible(true);
            field.set(entity, id);
        } catch (Exception ex) {
            throw new RuntimeException(ex);
        }
    }
}
