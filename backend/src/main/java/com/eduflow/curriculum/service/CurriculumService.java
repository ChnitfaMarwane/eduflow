package com.eduflow.curriculum.service;

import com.eduflow.auth.security.AuthenticatedUser;
import com.eduflow.common.error.ApiException;
import com.eduflow.common.error.ResourceNotFoundException;
import com.eduflow.curriculum.api.CurriculumDtos.CourseDetailResponse;
import com.eduflow.curriculum.api.CurriculumDtos.CourseSummaryResponse;
import com.eduflow.curriculum.api.CurriculumDtos.CreateCourseRequest;
import com.eduflow.curriculum.api.CurriculumDtos.CreateCurriculumRequest;
import com.eduflow.curriculum.api.CurriculumDtos.CurriculumSummaryResponse;
import com.eduflow.curriculum.api.CurriculumDtos.LessonDetailResponse;
import com.eduflow.curriculum.api.CurriculumDtos.LessonProgressResponse;
import com.eduflow.curriculum.api.CurriculumDtos.ModuleDetailResponse;
import com.eduflow.curriculum.api.CurriculumDtos.SkillTreeEdgeResponse;
import com.eduflow.curriculum.api.CurriculumDtos.SkillTreeNodeResponse;
import com.eduflow.curriculum.api.CurriculumDtos.SkillTreeResponse;
import com.eduflow.curriculum.api.CurriculumDtos.UpdateCourseConfigRequest;
import com.eduflow.curriculum.domain.CompletionSource;
import com.eduflow.curriculum.domain.Course;
import com.eduflow.curriculum.domain.CourseModule;
import com.eduflow.curriculum.domain.Curriculum;
import com.eduflow.curriculum.domain.Enrollment;
import com.eduflow.curriculum.domain.EnrollmentStatus;
import com.eduflow.curriculum.domain.Lesson;
import com.eduflow.curriculum.domain.LessonProgress;
import com.eduflow.curriculum.domain.ProgressStatus;
import com.eduflow.curriculum.domain.PublicationStatus;
import com.eduflow.curriculum.domain.Semester;
import com.eduflow.curriculum.prerequisite.LearnerEvaluationContext;
import com.eduflow.curriculum.prerequisite.PrerequisiteEvaluationResult;
import com.eduflow.curriculum.prerequisite.PrerequisiteEvaluator;
import com.eduflow.curriculum.prerequisite.PrerequisiteRule;
import com.eduflow.curriculum.repository.CourseModuleRepository;
import com.eduflow.curriculum.repository.CourseRepository;
import com.eduflow.curriculum.repository.CurriculumRepository;
import com.eduflow.curriculum.repository.EnrollmentRepository;
import com.eduflow.curriculum.repository.LessonProgressRepository;
import com.eduflow.curriculum.repository.LessonRepository;
import com.eduflow.curriculum.repository.SemesterRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class CurriculumService {

    private final CurriculumRepository curriculumRepository;
    private final SemesterRepository semesterRepository;
    private final CourseRepository courseRepository;
    private final CourseModuleRepository moduleRepository;
    private final LessonRepository lessonRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final LessonProgressRepository progressRepository;
    private final ProgressService progressService;
    private final PrerequisiteEvaluator prerequisiteEvaluator;
    private final CurriculumJsonCodec jsonCodec;

    public CurriculumService(
            CurriculumRepository curriculumRepository,
            SemesterRepository semesterRepository,
            CourseRepository courseRepository,
            CourseModuleRepository moduleRepository,
            LessonRepository lessonRepository,
            EnrollmentRepository enrollmentRepository,
            LessonProgressRepository progressRepository,
            ProgressService progressService,
            PrerequisiteEvaluator prerequisiteEvaluator,
            CurriculumJsonCodec jsonCodec
    ) {
        this.curriculumRepository = curriculumRepository;
        this.semesterRepository = semesterRepository;
        this.courseRepository = courseRepository;
        this.moduleRepository = moduleRepository;
        this.lessonRepository = lessonRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.progressRepository = progressRepository;
        this.progressService = progressService;
        this.prerequisiteEvaluator = prerequisiteEvaluator;
        this.jsonCodec = jsonCodec;
    }

    @Transactional(readOnly = true)
    public List<CurriculumSummaryResponse> listCurricula(AuthenticatedUser principal, boolean includeDrafts) {
        List<Curriculum> curricula = (includeDrafts && principal.canAuthorCurriculum())
                ? curriculumRepository.findAllByEstablishmentIdOrderByStableKeyAscVersionNumberDesc(principal.establishmentId())
                : curriculumRepository.findAllByEstablishmentIdAndPublicationStatusOrderByStableKeyAscVersionNumberDesc(
                        principal.establishmentId(),
                        PublicationStatus.PUBLISHED
                );

        return curricula.stream().map(this::toCurriculumSummary).toList();
    }

    @Transactional
    public CurriculumSummaryResponse createCurriculum(AuthenticatedUser principal, CreateCurriculumRequest request) {
        int nextVersion = curriculumRepository
                .findTopByEstablishmentIdAndStableKeyOrderByVersionNumberDesc(principal.establishmentId(), request.stableKey().trim())
                .map(c -> c.getVersionNumber() + 1)
                .orElse(1);

        Curriculum curriculum = new Curriculum();
        curriculum.setEstablishmentId(principal.establishmentId());
        curriculum.setStableKey(request.stableKey().trim());
        curriculum.setVersionNumber(nextVersion);
        curriculum.setTitle(request.title().trim());
        curriculum.setDescription(request.description());
        curriculum.setPublicationStatus(PublicationStatus.DRAFT);
        curriculum.setCreatedBy(principal.userId());
        curriculum = curriculumRepository.save(curriculum);

        return toCurriculumSummary(curriculum);
    }

    @Transactional
    public CurriculumSummaryResponse publishCurriculum(AuthenticatedUser principal, UUID curriculumId) {
        Curriculum curriculum = curriculumRepository.findByIdAndEstablishmentId(curriculumId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Curriculum", curriculumId));
        curriculum.setPublicationStatus(PublicationStatus.PUBLISHED);
        curriculum.setPublishedAt(Instant.now());
        curriculum = curriculumRepository.save(curriculum);
        return toCurriculumSummary(curriculum);
    }

    @Transactional(readOnly = true)
    public List<CourseSummaryResponse> listCourses(AuthenticatedUser principal, boolean includeDrafts) {
        List<Course> courses = (includeDrafts && principal.canAuthorCurriculum())
                ? courseRepository.findAllByEstablishmentIdOrderByCodeAscVersionNumberDesc(principal.establishmentId())
                : courseRepository.findAllByEstablishmentIdAndPublicationStatusOrderByCodeAsc(
                        principal.establishmentId(),
                        PublicationStatus.PUBLISHED
                );

        LearnerEvaluationContext evalCtx = progressService.buildLearnerContext(principal.establishmentId(), principal.userId());
        Map<UUID, EnrollmentStatus> enrollmentsByCourse = enrollmentRepository
                .findAllByEstablishmentIdAndLearnerId(principal.establishmentId(), principal.userId())
                .stream()
                .filter(e -> e.getStatus() != EnrollmentStatus.DROPPED)
                .collect(Collectors.toMap(Enrollment::getCourseId, Enrollment::getStatus, (a, b) -> a));

        Map<UUID, String> semesterTitles = new LinkedHashMap<>();
        courses.stream()
                .map(Course::getSemesterId)
                .filter(java.util.Objects::nonNull)
                .distinct()
                .forEach(sid -> semesterRepository.findById(sid).ifPresent(s -> semesterTitles.put(sid, s.getTitle())));

        return courses.stream()
                .map(c -> toCourseSummary(c, semesterTitles.get(c.getSemesterId()), evalCtx, enrollmentsByCourse.get(c.getId())))
                .toList();
    }

    @Transactional
    public CourseSummaryResponse createCourse(AuthenticatedUser principal, CreateCourseRequest request) {
        if (request.semesterId() != null) {
            semesterRepository.findByIdAndEstablishmentId(request.semesterId(), principal.establishmentId())
                    .orElseThrow(() -> new ResourceNotFoundException("Semester", request.semesterId()));
        }

        int nextVersion = courseRepository
                .findTopByEstablishmentIdAndStableKeyOrderByVersionNumberDesc(principal.establishmentId(), request.stableKey().trim())
                .map(c -> c.getVersionNumber() + 1)
                .orElse(1);

        Course course = new Course();
        course.setEstablishmentId(principal.establishmentId());
        course.setSemesterId(request.semesterId());
        course.setStableKey(request.stableKey().trim());
        course.setVersionNumber(nextVersion);
        course.setCode(request.code().trim());
        course.setTitle(request.title().trim());
        course.setDescription(request.description());
        course.setLanguage(request.language().trim().toLowerCase());
        course.setPublicationStatus(PublicationStatus.DRAFT);
        course.setMaxCapacity(request.maxCapacity());
        course.setAccessCode(request.accessCode() != null && !request.accessCode().isBlank() ? request.accessCode().trim() : null);
        course.setGamificationConfigJson(jsonCodec.writeGamificationConfig(request.gamificationConfig()));
        course.setPrerequisiteRuleJson(jsonCodec.writePrerequisiteRule(request.prerequisiteRule()));
        course.setInstructorId(principal.userId());
        course = courseRepository.save(course);

        LearnerEvaluationContext evalCtx = progressService.buildLearnerContext(principal.establishmentId(), principal.userId());
        String semTitle = course.getSemesterId() == null ? null : semesterRepository.findById(course.getSemesterId()).map(Semester::getTitle).orElse(null);
        return toCourseSummary(course, semTitle, evalCtx, null);
    }

    @Transactional
    public CourseSummaryResponse updateCourseConfig(
            AuthenticatedUser principal,
            UUID courseId,
            UpdateCourseConfigRequest request
    ) {
        Course course = courseRepository.findByIdAndEstablishmentId(courseId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Course", courseId));

        if (request.title() != null && !request.title().isBlank()) {
            course.setTitle(request.title().trim());
        }
        if (request.description() != null) {
            course.setDescription(request.description());
        }
        if (request.language() != null && !request.language().isBlank()) {
            course.setLanguage(request.language().trim().toLowerCase());
        }
        if (request.maxCapacity() != null) {
            course.setMaxCapacity(request.maxCapacity());
        }
        if (request.accessCode() != null) {
            course.setAccessCode(request.accessCode().isBlank() ? null : request.accessCode().trim());
        }
        if (request.gamificationConfig() != null) {
            course.setGamificationConfigJson(jsonCodec.writeGamificationConfig(request.gamificationConfig()));
        }
        if (request.prerequisiteRule() != null) {
            course.setPrerequisiteRuleJson(jsonCodec.writePrerequisiteRule(request.prerequisiteRule()));
        }
        course = courseRepository.save(course);

        LearnerEvaluationContext evalCtx = progressService.buildLearnerContext(principal.establishmentId(), principal.userId());
        String semTitle = course.getSemesterId() == null ? null : semesterRepository.findById(course.getSemesterId()).map(Semester::getTitle).orElse(null);
        return toCourseSummary(course, semTitle, evalCtx, null);
    }

    @Transactional
    public CourseSummaryResponse publishCourse(AuthenticatedUser principal, UUID courseId) {
        Course course = courseRepository.findByIdAndEstablishmentId(courseId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Course", courseId));
        course.setPublicationStatus(PublicationStatus.PUBLISHED);
        course.setPublishedAt(Instant.now());
        course = courseRepository.save(course);

        LearnerEvaluationContext evalCtx = progressService.buildLearnerContext(principal.establishmentId(), principal.userId());
        String semTitle = course.getSemesterId() == null ? null : semesterRepository.findById(course.getSemesterId()).map(Semester::getTitle).orElse(null);
        return toCourseSummary(course, semTitle, evalCtx, null);
    }

    @Transactional(readOnly = true)
    public CourseDetailResponse getCourseDetail(AuthenticatedUser principal, UUID courseId) {
        Course course = courseRepository.findByIdAndEstablishmentId(courseId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Course", courseId));

        if (course.getPublicationStatus() != PublicationStatus.PUBLISHED && !principal.canAuthorCurriculum()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "COURSE_NOT_PUBLISHED", "This course is not published yet.");
        }

        LearnerEvaluationContext evalCtx = progressService.buildLearnerContext(principal.establishmentId(), principal.userId());
        EnrollmentStatus myStatus = enrollmentRepository.findByLearnerIdAndCourseId(principal.userId(), course.getId())
                .map(Enrollment::getStatus)
                .filter(s -> s != EnrollmentStatus.DROPPED)
                .orElse(null);

        String semTitle = course.getSemesterId() == null ? null : semesterRepository.findById(course.getSemesterId()).map(Semester::getTitle).orElse(null);
        CourseSummaryResponse courseSummary = toCourseSummary(course, semTitle, evalCtx, myStatus);

        List<CourseModule> modules = moduleRepository.findAllByCourseIdOrderByOrderIndexAsc(course.getId());
        List<UUID> moduleIds = modules.stream().map(CourseModule::getId).toList();
        List<Lesson> allLessons = moduleIds.isEmpty() ? List.of() : lessonRepository.findAllByModuleIdInOrderByOrderIndexAsc(moduleIds);
        Map<UUID, List<Lesson>> lessonsByModule = allLessons.stream().collect(Collectors.groupingBy(Lesson::getModuleId));

        Map<UUID, LessonProgress> progressByLessonId = progressRepository
                .findAllByEstablishmentIdAndLearnerIdAndCourseStableKey(principal.establishmentId(), principal.userId(), course.getStableKey())
                .stream()
                .collect(Collectors.toMap(LessonProgress::getLessonId, Function.identity(), (a, b) -> a));

        List<ModuleDetailResponse> moduleResponses = modules.stream().map(mod -> {
            PrerequisiteRule modRule = jsonCodec.readPrerequisiteRule(mod.getPrerequisiteRuleJson());
            PrerequisiteEvaluationResult modEval = prerequisiteEvaluator.evaluate(modRule, evalCtx);

            List<LessonDetailResponse> lessonResponses = lessonsByModule.getOrDefault(mod.getId(), List.of()).stream()
                    .sorted(Comparator.comparingInt(Lesson::getOrderIndex))
                    .map(lesson -> {
                        PrerequisiteRule lessonRule = jsonCodec.readPrerequisiteRule(lesson.getPrerequisiteRuleJson());
                        PrerequisiteEvaluationResult lessonEval = prerequisiteEvaluator.evaluate(lessonRule, evalCtx);
                        LessonProgress lp = progressByLessonId.get(lesson.getId());
                        LessonProgressResponse progressDto = lp != null
                                ? progressService.toResponse(lp)
                                : new LessonProgressResponse(lesson.getId(), lesson.getStableKey(), ProgressStatus.NOT_STARTED, CompletionSource.STANDARD, 0, 0, null, null);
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
                                lessonRule,
                                lessonEval,
                                progressDto
                        );
                    })
                    .toList();

            return new ModuleDetailResponse(
                    mod.getId(),
                    mod.getStableKey(),
                    mod.getTitle(),
                    mod.getDescription(),
                    mod.getOrderIndex(),
                    modRule,
                    modEval,
                    lessonResponses
            );
        }).toList();

        return new CourseDetailResponse(courseSummary, moduleResponses);
    }

    /**
     * Builds the full Skill Tree graph (nodes + prerequisite dependency edges)
     * for React Flow, evaluated live against the learner's version-independent achievements.
     */
    @Transactional(readOnly = true)
    public SkillTreeResponse getSkillTree(AuthenticatedUser principal, UUID curriculumId) {
        Curriculum curriculum;
        if (curriculumId != null) {
            curriculum = curriculumRepository.findByIdAndEstablishmentId(curriculumId, principal.establishmentId())
                    .orElseThrow(() -> new ResourceNotFoundException("Curriculum", curriculumId));
        } else {
            curriculum = curriculumRepository
                    .findAllByEstablishmentIdAndPublicationStatusOrderByStableKeyAscVersionNumberDesc(
                            principal.establishmentId(),
                            PublicationStatus.PUBLISHED
                    )
                    .stream()
                    .findFirst()
                    .orElseThrow(() -> new ResourceNotFoundException("Curriculum", "default-published"));
        }

        List<Semester> semesters = semesterRepository.findAllByCurriculumIdOrderByOrderIndexAsc(curriculum.getId());
        Map<UUID, Semester> semesterMap = semesters.stream().collect(Collectors.toMap(Semester::getId, Function.identity()));
        List<UUID> semesterIds = semesters.stream().map(Semester::getId).toList();

        List<Course> courses = semesterIds.isEmpty()
                ? List.of()
                : courseRepository.findAllBySemesterIdInOrderByCodeAsc(semesterIds).stream()
                        .filter(c -> c.getPublicationStatus() == PublicationStatus.PUBLISHED || principal.canAuthorCurriculum())
                        .toList();

        LearnerEvaluationContext evalCtx = progressService.buildLearnerContext(principal.establishmentId(), principal.userId());
        Map<UUID, EnrollmentStatus> enrollmentsByCourse = enrollmentRepository
                .findAllByEstablishmentIdAndLearnerId(principal.establishmentId(), principal.userId())
                .stream()
                .filter(e -> e.getStatus() != EnrollmentStatus.DROPPED)
                .collect(Collectors.toMap(Enrollment::getCourseId, Enrollment::getStatus, (a, b) -> a));

        Set<String> validCourseKeys = courses.stream().map(Course::getStableKey).collect(Collectors.toSet());
        List<SkillTreeNodeResponse> nodes = new ArrayList<>();
        List<SkillTreeEdgeResponse> edges = new ArrayList<>();

        for (Course course : courses) {
            Semester sem = semesterMap.get(course.getSemesterId());
            PrerequisiteRule rule = jsonCodec.readPrerequisiteRule(course.getPrerequisiteRuleJson());
            PrerequisiteEvaluationResult eval = prerequisiteEvaluator.evaluate(rule, evalCtx);

            LessonStats stats = computeLessonStats(course, evalCtx);
            boolean isCompleted = evalCtx.isCompleted(course.getStableKey())
                    || (stats.totalLessons() > 0 && stats.completedLessons() >= stats.totalLessons());

            String state = isCompleted ? "COMPLETED" : (eval.satisfied() ? "UNLOCKED" : "LOCKED");

            nodes.add(new SkillTreeNodeResponse(
                    course.getId(),
                    course.getStableKey(),
                    course.getCode(),
                    course.getTitle(),
                    course.getLanguage(),
                    sem != null ? sem.getId() : null,
                    sem != null ? sem.getTitle() : "Standalone",
                    sem != null ? sem.getOrderIndex() : 99,
                    course.getPublicationStatus(),
                    jsonCodec.readGamificationConfig(course.getGamificationConfigJson()),
                    state,
                    stats.progressPercentage(),
                    stats.completedLessons(),
                    stats.totalLessons(),
                    enrollmentsByCourse.get(course.getId()),
                    eval
            ));

            for (String targetKey : prerequisiteEvaluator.extractTargetKeys(rule)) {
                if (validCourseKeys.contains(targetKey)) {
                    boolean edgeSatisfied = evalCtx.isCompleted(targetKey);
                    edges.add(new SkillTreeEdgeResponse(
                            targetKey + "->" + course.getStableKey(),
                            targetKey,
                            course.getStableKey(),
                            edgeSatisfied
                    ));
                }
            }
        }

        return new SkillTreeResponse(toCurriculumSummary(curriculum), nodes, edges);
    }

    private CurriculumSummaryResponse toCurriculumSummary(Curriculum curriculum) {
        List<Semester> semesters = semesterRepository.findAllByCurriculumIdOrderByOrderIndexAsc(curriculum.getId());
        List<UUID> semIds = semesters.stream().map(Semester::getId).toList();
        int courseCount = semIds.isEmpty() ? 0 : courseRepository.findAllBySemesterIdInOrderByCodeAsc(semIds).size();
        return new CurriculumSummaryResponse(
                curriculum.getId(),
                curriculum.getStableKey(),
                curriculum.getVersionNumber(),
                curriculum.getTitle(),
                curriculum.getDescription(),
                curriculum.getPublicationStatus(),
                curriculum.getPublishedAt(),
                semesters.size(),
                courseCount
        );
    }

    private CourseSummaryResponse toCourseSummary(
            Course course,
            String semesterTitle,
            LearnerEvaluationContext evalCtx,
            EnrollmentStatus myEnrollmentStatus
    ) {
        PrerequisiteRule rule = jsonCodec.readPrerequisiteRule(course.getPrerequisiteRuleJson());
        PrerequisiteEvaluationResult eval = prerequisiteEvaluator.evaluate(rule, evalCtx);
        LessonStats stats = computeLessonStats(course, evalCtx);
        long activeCount = enrollmentRepository.countByCourseIdAndStatus(course.getId(), EnrollmentStatus.ACTIVE);
        long waitlistCount = enrollmentRepository.countByCourseIdAndStatus(course.getId(), EnrollmentStatus.WAITLISTED);

        return new CourseSummaryResponse(
                course.getId(),
                course.getSemesterId(),
                semesterTitle,
                course.getStableKey(),
                course.getVersionNumber(),
                course.getCode(),
                course.getTitle(),
                course.getDescription(),
                course.getLanguage(),
                course.getPublicationStatus(),
                course.getMaxCapacity(),
                activeCount,
                waitlistCount,
                course.getAccessCode(),
                jsonCodec.readGamificationConfig(course.getGamificationConfigJson()),
                rule,
                eval,
                myEnrollmentStatus,
                stats.totalLessons(),
                stats.completedLessons(),
                stats.progressPercentage()
        );
    }

    private LessonStats computeLessonStats(Course course, LearnerEvaluationContext evalCtx) {
        List<CourseModule> modules = moduleRepository.findAllByCourseIdOrderByOrderIndexAsc(course.getId());
        List<UUID> modIds = modules.stream().map(CourseModule::getId).toList();
        List<Lesson> lessons = modIds.isEmpty() ? List.of() : lessonRepository.findAllByModuleIdInOrderByOrderIndexAsc(modIds);
        int total = lessons.size();
        int completed = (int) lessons.stream().filter(l -> evalCtx.isCompleted(l.getStableKey())).count();
        double pct = total == 0 ? 0.0 : Math.round((completed * 1000.0) / total) / 10.0;
        return new LessonStats(total, completed, pct);
    }

    private record LessonStats(int totalLessons, int completedLessons, double progressPercentage) {
    }
}
