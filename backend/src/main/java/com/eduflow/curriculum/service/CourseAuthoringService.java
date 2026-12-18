package com.eduflow.curriculum.service;

import com.eduflow.auth.security.AuthenticatedUser;
import com.eduflow.common.error.ApiException;
import com.eduflow.common.error.ResourceNotFoundException;
import com.eduflow.curriculum.api.CurriculumDtos.LessonDetailResponse;
import com.eduflow.curriculum.api.CurriculumDtos.LessonProgressResponse;
import com.eduflow.curriculum.api.CurriculumDtos.ModuleDetailResponse;
import com.eduflow.curriculum.domain.CompletionSource;
import com.eduflow.curriculum.domain.Course;
import com.eduflow.curriculum.domain.CourseModule;
import com.eduflow.curriculum.domain.Lesson;
import com.eduflow.curriculum.domain.LessonType;
import com.eduflow.curriculum.domain.ProgressStatus;
import com.eduflow.curriculum.prerequisite.PrerequisiteEvaluationResult;
import com.eduflow.curriculum.repository.CourseModuleRepository;
import com.eduflow.curriculum.repository.CourseRepository;
import com.eduflow.curriculum.repository.LessonRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.text.Normalizer;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Course Studio authoring service for creating and updating modules (chapters) and lessons.
 */
@Service
public class CourseAuthoringService {

    private final CourseRepository courseRepository;
    private final CourseModuleRepository moduleRepository;
    private final LessonRepository lessonRepository;
    private final CurriculumJsonCodec jsonCodec;

    public CourseAuthoringService(
            CourseRepository courseRepository,
            CourseModuleRepository moduleRepository,
            LessonRepository lessonRepository,
            CurriculumJsonCodec jsonCodec
    ) {
        this.courseRepository = courseRepository;
        this.moduleRepository = moduleRepository;
        this.lessonRepository = lessonRepository;
        this.jsonCodec = jsonCodec;
    }

    @Transactional
    public ModuleDetailResponse createModule(
            AuthenticatedUser principal,
            UUID courseId,
            String title,
            String description
    ) {
        requireAuthor(principal);
        Course course = requireCourse(principal, courseId);

        String cleanTitle = requireText(title, "title", 255);
        List<CourseModule> existing = moduleRepository.findAllByCourseIdOrderByOrderIndexAsc(course.getId());
        int nextOrder = existing.stream().mapToInt(CourseModule::getOrderIndex).max().orElse(0) + 1;
        Set<String> usedKeys = existing.stream().map(CourseModule::getStableKey).collect(Collectors.toSet());

        CourseModule mod = new CourseModule();
        mod.setEstablishmentId(principal.establishmentId());
        mod.setCourseId(course.getId());
        mod.setTitle(cleanTitle);
        mod.setDescription(description == null || description.isBlank() ? null : description.trim());
        mod.setOrderIndex(nextOrder);
        mod.setStableKey(uniqueKey(course.getStableKey() + "-m" + nextOrder + "-" + slug(cleanTitle, 32), usedKeys, 100));
        mod = moduleRepository.save(mod);

        return toModuleDetail(mod, List.of());
    }

    @Transactional
    public ModuleDetailResponse updateModule(
            AuthenticatedUser principal,
            UUID courseId,
            UUID moduleId,
            String title,
            String description
    ) {
        requireAuthor(principal);
        requireCourse(principal, courseId);
        CourseModule mod = requireModule(principal, courseId, moduleId);

        if (title != null) {
            mod.setTitle(requireText(title, "title", 255));
        }
        if (description != null) {
            mod.setDescription(description.isBlank() ? null : description.trim());
        }
        mod = moduleRepository.save(mod);

        List<Lesson> lessons = lessonRepository.findAllByModuleIdOrderByOrderIndexAsc(mod.getId());
        return toModuleDetail(mod, lessons);
    }

    @Transactional
    public LessonDetailResponse createLesson(
            AuthenticatedUser principal,
            UUID courseId,
            UUID moduleId,
            String title,
            String contentMarkdown,
            LessonType lessonType,
            Integer estimatedMinutes,
            List<String> keyTakeaways
    ) {
        requireAuthor(principal);
        requireCourse(principal, courseId);
        CourseModule mod = requireModule(principal, courseId, moduleId);

        String cleanTitle = requireText(title, "title", 255);
        List<Lesson> existing = lessonRepository.findAllByModuleIdOrderByOrderIndexAsc(mod.getId());
        int nextOrder = existing.stream().mapToInt(Lesson::getOrderIndex).max().orElse(0) + 1;
        Set<String> usedKeys = existing.stream().map(Lesson::getStableKey).collect(Collectors.toSet());

        Lesson lesson = new Lesson();
        lesson.setEstablishmentId(principal.establishmentId());
        lesson.setModuleId(mod.getId());
        lesson.setTitle(cleanTitle);
        lesson.setContentMarkdown(contentMarkdown == null ? "" : contentMarkdown);
        lesson.setLessonType(lessonType == null ? LessonType.ARTICLE : lessonType);
        lesson.setEstimatedMinutes(clampMinutes(estimatedMinutes, 15));
        lesson.setVideoDurationSeconds(0);
        lesson.setKeyTakeawaysJson(jsonCodec.writeTakeaways(sanitizeTakeaways(keyTakeaways)));
        lesson.setOrderIndex(nextOrder);
        lesson.setStableKey(uniqueKey(mod.getStableKey() + "-l" + nextOrder + "-" + slug(cleanTitle, 28), usedKeys, 100));
        lesson = lessonRepository.save(lesson);

        return toLessonDetail(lesson);
    }

    @Transactional
    public LessonDetailResponse updateLesson(
            AuthenticatedUser principal,
            UUID courseId,
            UUID moduleId,
            UUID lessonId,
            String title,
            String contentMarkdown,
            LessonType lessonType,
            Integer estimatedMinutes,
            List<String> keyTakeaways
    ) {
        requireAuthor(principal);
        requireCourse(principal, courseId);
        CourseModule mod = requireModule(principal, courseId, moduleId);
        Lesson lesson = lessonRepository.findByIdAndEstablishmentId(lessonId, principal.establishmentId())
                .filter(l -> mod.getId().equals(l.getModuleId()))
                .orElseThrow(() -> new ResourceNotFoundException("Lesson", lessonId));

        if (title != null) {
            lesson.setTitle(requireText(title, "title", 255));
        }
        if (contentMarkdown != null) {
            lesson.setContentMarkdown(contentMarkdown);
        }
        if (lessonType != null) {
            lesson.setLessonType(lessonType);
        }
        if (estimatedMinutes != null) {
            lesson.setEstimatedMinutes(clampMinutes(estimatedMinutes, lesson.getEstimatedMinutes()));
        }
        if (keyTakeaways != null) {
            lesson.setKeyTakeawaysJson(jsonCodec.writeTakeaways(sanitizeTakeaways(keyTakeaways)));
        }
        lesson = lessonRepository.save(lesson);

        return toLessonDetail(lesson);
    }

    // ------------------------------------------------------------------ helpers

    private ModuleDetailResponse toModuleDetail(CourseModule mod, List<Lesson> lessons) {
        List<LessonDetailResponse> lessonDtos = lessons.stream()
                .sorted(Comparator.comparingInt(Lesson::getOrderIndex))
                .map(this::toLessonDetail)
                .toList();
        return new ModuleDetailResponse(
                mod.getId(),
                mod.getStableKey(),
                mod.getTitle(),
                mod.getDescription(),
                mod.getOrderIndex(),
                jsonCodec.readPrerequisiteRule(mod.getPrerequisiteRuleJson()),
                PrerequisiteEvaluationResult.unlockedByDefault(),
                lessonDtos
        );
    }

    private LessonDetailResponse toLessonDetail(Lesson lesson) {
        LessonProgressResponse emptyProgress = new LessonProgressResponse(
                lesson.getId(),
                lesson.getStableKey(),
                ProgressStatus.NOT_STARTED,
                CompletionSource.STANDARD,
                0,
                0,
                null,
                null
        );
        return new LessonDetailResponse(
                lesson.getId(),
                lesson.getStableKey(),
                lesson.getTitle(),
                lesson.getContentMarkdown(),
                lesson.getLessonType(),
                lesson.getEstimatedMinutes(),
                lesson.getVideoDurationSeconds(),
                jsonCodec.readTakeaways(lesson.getKeyTakeawaysJson()),
                lesson.getOrderIndex(),
                jsonCodec.readPrerequisiteRule(lesson.getPrerequisiteRuleJson()),
                PrerequisiteEvaluationResult.unlockedByDefault(),
                emptyProgress
        );
    }

    private Course requireCourse(AuthenticatedUser principal, UUID courseId) {
        return courseRepository.findByIdAndEstablishmentId(courseId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Course", courseId));
    }

    private CourseModule requireModule(AuthenticatedUser principal, UUID courseId, UUID moduleId) {
        return moduleRepository.findByIdAndEstablishmentId(moduleId, principal.establishmentId())
                .filter(m -> courseId.equals(m.getCourseId()))
                .orElseThrow(() -> new ResourceNotFoundException("CourseModule", moduleId));
    }

    private static void requireAuthor(AuthenticatedUser principal) {
        if (!principal.canAuthorCurriculum()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Only instructors and staff can author courses.");
        }
    }

    private static String requireText(String value, String field, int max) {
        String trimmed = value == null ? "" : value.trim();
        if (trimmed.isEmpty() || trimmed.length() > max) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", "'" + field + "' must be 1-" + max + " characters.");
        }
        return trimmed;
    }

    private static int clampMinutes(Integer minutes, int fallback) {
        if (minutes == null) {
            return fallback;
        }
        if (minutes < 1 || minutes > 600) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INPUT", "'estimatedMinutes' must be between 1 and 600.");
        }
        return minutes;
    }

    private static List<String> sanitizeTakeaways(List<String> takeaways) {
        if (takeaways == null) {
            return List.of();
        }
        return takeaways.stream()
                .filter(s -> s != null && !s.isBlank())
                .map(String::trim)
                .limit(10)
                .toList();
    }

    private static String slug(String raw, int maxLen) {
        if (raw == null || raw.isBlank()) {
            return "item";
        }
        String normalized = Normalizer.normalize(raw, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-|-$)", "");
        if (normalized.isEmpty()) {
            return "item";
        }
        return normalized.length() > maxLen ? normalized.substring(0, maxLen) : normalized;
    }

    private static String uniqueKey(String base, Set<String> used, int maxLen) {
        String trimmed = base.length() > maxLen ? base.substring(0, maxLen) : base;
        if (!used.contains(trimmed)) {
            return trimmed;
        }
        String suffix = "-" + UUID.randomUUID().toString().substring(0, 6);
        int headLen = Math.max(1, maxLen - suffix.length());
        String head = trimmed.length() > headLen ? trimmed.substring(0, headLen) : trimmed;
        return head + suffix;
    }
}
