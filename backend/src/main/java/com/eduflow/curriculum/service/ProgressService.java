package com.eduflow.curriculum.service;

import com.eduflow.auth.security.AuthenticatedUser;
import com.eduflow.common.error.ResourceNotFoundException;
import com.eduflow.curriculum.api.CurriculumDtos.LessonProgressResponse;
import com.eduflow.curriculum.api.CurriculumDtos.UpdateLessonProgressRequest;
import com.eduflow.curriculum.domain.CompletionSource;
import com.eduflow.curriculum.domain.Course;
import com.eduflow.curriculum.domain.CourseModule;
import com.eduflow.curriculum.domain.EnrollmentStatus;
import com.eduflow.curriculum.domain.Lesson;
import com.eduflow.curriculum.domain.LessonProgress;
import com.eduflow.curriculum.domain.ProgressStatus;
import com.eduflow.curriculum.prerequisite.LearnerEvaluationContext;
import com.eduflow.curriculum.repository.CourseModuleRepository;
import com.eduflow.curriculum.repository.CourseRepository;
import com.eduflow.curriculum.repository.EnrollmentRepository;
import com.eduflow.curriculum.repository.LessonProgressRepository;
import com.eduflow.curriculum.repository.LessonRepository;
import com.eduflow.gamification.event.LessonCompletedEvent;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class ProgressService {

    private final LessonRepository lessonRepository;
    private final CourseModuleRepository moduleRepository;
    private final CourseRepository courseRepository;
    private final LessonProgressRepository progressRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final ApplicationEventPublisher eventPublisher;

    public ProgressService(
            LessonRepository lessonRepository,
            CourseModuleRepository moduleRepository,
            CourseRepository courseRepository,
            LessonProgressRepository progressRepository,
            EnrollmentRepository enrollmentRepository,
            ApplicationEventPublisher eventPublisher
    ) {
        this.lessonRepository = lessonRepository;
        this.moduleRepository = moduleRepository;
        this.courseRepository = courseRepository;
        this.progressRepository = progressRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.eventPublisher = eventPublisher;
    }

    @Transactional
    public LessonProgressResponse updateLessonProgress(
            AuthenticatedUser principal,
            UUID lessonId,
            UpdateLessonProgressRequest request
    ) {
        Lesson lesson = lessonRepository.findByIdAndEstablishmentId(lessonId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Lesson", lessonId));
        CourseModule module = moduleRepository.findByIdAndEstablishmentId(lesson.getModuleId(), principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("CourseModule", lesson.getModuleId()));
        Course course = courseRepository.findByIdAndEstablishmentId(module.getCourseId(), principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Course", module.getCourseId()));

        LessonProgress progress = progressRepository.findByLearnerIdAndLessonId(principal.userId(), lessonId)
                .orElseGet(() -> {
                    LessonProgress fresh = new LessonProgress();
                    fresh.setEstablishmentId(principal.establishmentId());
                    fresh.setLearnerId(principal.userId());
                    fresh.setLessonId(lessonId);
                    fresh.setLessonStableKey(lesson.getStableKey());
                    fresh.setCourseStableKey(course.getStableKey());
                    return fresh;
                });

        progress.setCumulativeActiveSeconds(progress.getCumulativeActiveSeconds() + Math.max(0, request.deltaActiveSeconds()));
        progress.setVideoResumePositionSeconds(Math.max(0, request.videoResumePositionSeconds()));

        if (request.scorePercentage() != null) {
            Double existing = progress.getScorePercentage();
            progress.setScorePercentage(existing == null ? request.scorePercentage() : Math.max(existing, request.scorePercentage()));
        }

        // Preserve COMPLETED state if already completed
        boolean newlyCompleted = false;
        if (progress.getStatus() != ProgressStatus.COMPLETED) {
            progress.setStatus(request.status());
            if (request.status() == ProgressStatus.COMPLETED) {
                progress.setCompletionSource(CompletionSource.STANDARD);
                progress.setCompletedAt(Instant.now());
                newlyCompleted = true;
            }
        } else if (progress.getCompletedAt() == null) {
            progress.setCompletedAt(Instant.now());
        }

        progress = progressRepository.save(progress);

        // If all lessons in the course are now completed, mark active enrollment as COMPLETED
        refreshCourseEnrollmentCompletion(principal.establishmentId(), principal.userId(), course);

        if (newlyCompleted) {
            eventPublisher.publishEvent(new LessonCompletedEvent(
                    principal.establishmentId(),
                    principal.userId(),
                    course.getId(),
                    module.getId(),
                    lesson.getId(),
                    lesson.getStableKey(),
                    false
            ));
        }

        return toResponse(progress);
    }

    @Transactional(readOnly = true)
    public List<LessonProgressResponse> getCourseProgress(AuthenticatedUser principal, UUID courseId) {
        Course course = courseRepository.findByIdAndEstablishmentId(courseId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Course", courseId));

        return progressRepository.findAllByEstablishmentIdAndLearnerIdAndCourseStableKey(
                        principal.establishmentId(),
                        principal.userId(),
                        course.getStableKey()
                )
                .stream()
                .map(this::toResponse)
                .toList();
    }

    /**
     * Builds a version-independent evaluation context for the Compound Prerequisite Engine.
     * Completions and best scores are indexed by stableKey so curriculum version upgrades
     * never invalidate prior achievements.
     */
    @Transactional(readOnly = true)
    public LearnerEvaluationContext buildLearnerContext(UUID establishmentId, UUID learnerId) {
        List<LessonProgress> allProgress = progressRepository.findAllByEstablishmentIdAndLearnerId(establishmentId, learnerId);

        Set<String> completedKeys = new HashSet<>();
        Map<String, Double> bestScores = new HashMap<>();
        Map<String, Set<String>> completedLessonsByCourseKey = new HashMap<>();
        Map<String, List<Double>> scoresByCourseKey = new HashMap<>();

        for (LessonProgress lp : allProgress) {
            if (lp.getStatus() == ProgressStatus.COMPLETED) {
                completedKeys.add(lp.getLessonStableKey());
                completedLessonsByCourseKey
                        .computeIfAbsent(lp.getCourseStableKey(), ignored -> new HashSet<>())
                        .add(lp.getLessonStableKey());
            }
            if (lp.getScorePercentage() != null) {
                bestScores.merge(lp.getLessonStableKey(), lp.getScorePercentage(), Math::max);
                scoresByCourseKey
                        .computeIfAbsent(lp.getCourseStableKey(), ignored -> new java.util.ArrayList<>())
                        .add(lp.getScorePercentage());
            }
        }

        // Derive course-level completion & aggregate score across versions using stableKey
        List<Course> establishmentCourses = courseRepository.findAllByEstablishmentIdOrderByCodeAscVersionNumberDesc(establishmentId);
        List<UUID> courseIds = establishmentCourses.stream().map(Course::getId).toList();
        List<CourseModule> modules = courseIds.isEmpty() ? List.of() : moduleRepository.findAllByCourseIdInOrderByOrderIndexAsc(courseIds);
        Map<UUID, List<UUID>> moduleIdsByCourse = modules.stream()
                .collect(Collectors.groupingBy(CourseModule::getCourseId, Collectors.mapping(CourseModule::getId, Collectors.toList())));
        List<UUID> allModuleIds = modules.stream().map(CourseModule::getId).toList();
        List<Lesson> lessons = allModuleIds.isEmpty() ? List.of() : lessonRepository.findAllByModuleIdInOrderByOrderIndexAsc(allModuleIds);
        Map<UUID, List<Lesson>> lessonsByModule = lessons.stream()
                .collect(Collectors.groupingBy(Lesson::getModuleId));

        for (Course course : establishmentCourses) {
            List<UUID> cModIds = moduleIdsByCourse.getOrDefault(course.getId(), List.of());
            List<Lesson> courseLessons = cModIds.stream()
                    .flatMap(mid -> lessonsByModule.getOrDefault(mid, List.of()).stream())
                    .toList();
            if (!courseLessons.isEmpty()) {
                Set<String> doneInCourse = completedLessonsByCourseKey.getOrDefault(course.getStableKey(), Set.of());
                boolean allDone = courseLessons.stream().allMatch(l -> doneInCourse.contains(l.getStableKey()));
                if (allDone) {
                    completedKeys.add(course.getStableKey());
                }
            }
            List<Double> courseScores = scoresByCourseKey.get(course.getStableKey());
            if (courseScores != null && !courseScores.isEmpty()) {
                double avg = courseScores.stream().mapToDouble(Double::doubleValue).average().orElse(0.0);
                bestScores.merge(course.getStableKey(), avg, Math::max);
            }
        }

        // Also treat COMPLETED enrollments as course completion
        enrollmentRepository.findAllByEstablishmentIdAndLearnerId(establishmentId, learnerId).stream()
                .filter(e -> e.getStatus() == EnrollmentStatus.COMPLETED)
                .forEach(e -> establishmentCourses.stream()
                        .filter(c -> c.getId().equals(e.getCourseId()))
                        .findFirst()
                        .ifPresent(c -> completedKeys.add(c.getStableKey())));

        return new LearnerEvaluationContext(
                Set.copyOf(completedKeys),
                Map.copyOf(bestScores),
                Instant.now()
        );
    }

    public void refreshCourseEnrollmentCompletion(UUID establishmentId, UUID learnerId, Course course) {
        List<CourseModule> modules = moduleRepository.findAllByCourseIdOrderByOrderIndexAsc(course.getId());
        List<UUID> moduleIds = modules.stream().map(CourseModule::getId).toList();
        List<Lesson> lessons = moduleIds.isEmpty() ? List.of() : lessonRepository.findAllByModuleIdInOrderByOrderIndexAsc(moduleIds);
        if (lessons.isEmpty()) {
            return;
        }
        Set<String> completedLessonKeys = progressRepository
                .findAllByEstablishmentIdAndLearnerIdAndCourseStableKey(establishmentId, learnerId, course.getStableKey())
                .stream()
                .filter(lp -> lp.getStatus() == ProgressStatus.COMPLETED)
                .map(LessonProgress::getLessonStableKey)
                .collect(Collectors.toSet());

        boolean allCompleted = lessons.stream().allMatch(l -> completedLessonKeys.contains(l.getStableKey()));
        if (allCompleted) {
            enrollmentRepository.findByLearnerIdAndCourseId(learnerId, course.getId()).ifPresent(enrollment -> {
                if (enrollment.getStatus() == EnrollmentStatus.ACTIVE) {
                    enrollment.setStatus(EnrollmentStatus.COMPLETED);
                    enrollmentRepository.save(enrollment);
                }
            });
        }
    }

    public LessonProgressResponse toResponse(LessonProgress lp) {
        return new LessonProgressResponse(
                lp.getLessonId(),
                lp.getLessonStableKey(),
                lp.getStatus(),
                lp.getCompletionSource() != null ? lp.getCompletionSource() : CompletionSource.STANDARD,
                lp.getCumulativeActiveSeconds(),
                lp.getVideoResumePositionSeconds(),
                lp.getScorePercentage(),
                lp.getCompletedAt()
        );
    }
}
