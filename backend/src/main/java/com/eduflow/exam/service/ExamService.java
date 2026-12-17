package com.eduflow.exam.service;

import com.eduflow.auth.security.AuthenticatedUser;
import com.eduflow.common.error.ApiException;
import com.eduflow.common.error.ResourceNotFoundException;
import com.eduflow.curriculum.domain.Course;
import com.eduflow.curriculum.domain.EnrollmentStatus;
import com.eduflow.curriculum.prerequisite.LearnerEvaluationContext;
import com.eduflow.curriculum.prerequisite.PrerequisiteEvaluationResult;
import com.eduflow.curriculum.prerequisite.PrerequisiteEvaluator;
import com.eduflow.curriculum.prerequisite.PrerequisiteRule;
import com.eduflow.curriculum.repository.CourseRepository;
import com.eduflow.curriculum.repository.EnrollmentRepository;
import com.eduflow.curriculum.service.CurriculumJsonCodec;
import com.eduflow.curriculum.service.ProgressService;
import com.eduflow.exam.api.ExamDtos.AccommodationResponse;
import com.eduflow.exam.api.ExamDtos.BatchSaveAnswersRequest;
import com.eduflow.exam.api.ExamDtos.CandidateQuestionDto;
import com.eduflow.exam.api.ExamDtos.CreateExamRequest;
import com.eduflow.exam.api.ExamDtos.CreateQuestionRequest;
import com.eduflow.exam.api.ExamDtos.ExamAttemptSessionResponse;
import com.eduflow.exam.api.ExamDtos.ExamSummaryResponse;
import com.eduflow.exam.api.ExamDtos.QuestionBankResponse;
import com.eduflow.exam.api.ExamDtos.QuestionOption;
import com.eduflow.exam.api.ExamDtos.SaveAnswerAckResponse;
import com.eduflow.exam.api.ExamDtos.SaveAnswerRequest;
import com.eduflow.exam.api.ExamDtos.SavedAnswerDto;
import com.eduflow.exam.api.ExamDtos.SelectionPolicy;
import com.eduflow.exam.api.ExamDtos.SetAccommodationRequest;
import com.eduflow.exam.domain.AttemptStatus;
import com.eduflow.exam.domain.Difficulty;
import com.eduflow.exam.domain.Exam;
import com.eduflow.exam.domain.ExamAccommodation;
import com.eduflow.exam.domain.ExamAnswer;
import com.eduflow.exam.domain.ExamAttempt;
import com.eduflow.exam.domain.GradingStatus;
import com.eduflow.exam.domain.QuestionBankItem;
import com.eduflow.exam.repository.ExamAccommodationRepository;
import com.eduflow.exam.repository.ExamAnswerRepository;
import com.eduflow.exam.repository.ExamAttemptRepository;
import com.eduflow.exam.repository.ExamRepository;
import com.eduflow.exam.repository.QuestionBankRepository;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class ExamService {

    private static final long DEADLINE_NETWORK_GRACE_SECONDS = 5L;
    private static final TypeReference<List<QuestionOption>> OPTION_LIST_TYPE = new TypeReference<>() {};
    private static final TypeReference<Map<String, Object>> MAP_TYPE = new TypeReference<>() {};
    private static final TypeReference<List<UUID>> UUID_LIST_TYPE = new TypeReference<>() {};
    private static final TypeReference<Map<UUID, List<String>>> OPTION_ORDER_TYPE = new TypeReference<>() {};
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final QuestionBankRepository questionRepository;
    private final ExamRepository examRepository;
    private final ExamAccommodationRepository accommodationRepository;
    private final ExamAttemptRepository attemptRepository;
    private final ExamAnswerRepository answerRepository;
    private final CourseRepository courseRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final ProgressService progressService;
    private final PrerequisiteEvaluator prerequisiteEvaluator;
    private final CurriculumJsonCodec curriculumJsonCodec;
    private final ExamEncryptionService encryptionService;
    private final ExamAnswerRedisBuffer redisBuffer;
    private final AutoGraderService autoGraderService;
    private final SimpMessagingTemplate messagingTemplate;
    private final ObjectMapper objectMapper;

    public ExamService(
            QuestionBankRepository questionRepository,
            ExamRepository examRepository,
            ExamAccommodationRepository accommodationRepository,
            ExamAttemptRepository attemptRepository,
            ExamAnswerRepository answerRepository,
            CourseRepository courseRepository,
            EnrollmentRepository enrollmentRepository,
            ProgressService progressService,
            PrerequisiteEvaluator prerequisiteEvaluator,
            CurriculumJsonCodec curriculumJsonCodec,
            ExamEncryptionService encryptionService,
            ExamAnswerRedisBuffer redisBuffer,
            AutoGraderService autoGraderService,
            SimpMessagingTemplate messagingTemplate,
            ObjectMapper objectMapper
    ) {
        this.questionRepository = questionRepository;
        this.examRepository = examRepository;
        this.accommodationRepository = accommodationRepository;
        this.attemptRepository = attemptRepository;
        this.answerRepository = answerRepository;
        this.courseRepository = courseRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.progressService = progressService;
        this.prerequisiteEvaluator = prerequisiteEvaluator;
        this.curriculumJsonCodec = curriculumJsonCodec;
        this.encryptionService = encryptionService;
        this.redisBuffer = redisBuffer;
        this.autoGraderService = autoGraderService;
        this.messagingTemplate = messagingTemplate;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public List<QuestionBankResponse> listQuestions(AuthenticatedUser principal, UUID courseId) {
        courseRepository.findByIdAndEstablishmentId(courseId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Course", courseId));
        return questionRepository.findAllByEstablishmentIdAndCourseIdOrderByCreatedAtAsc(principal.establishmentId(), courseId)
                .stream()
                .map(this::toQuestionResponse)
                .toList();
    }

    @Transactional
    public QuestionBankResponse createQuestion(AuthenticatedUser principal, CreateQuestionRequest request) {
        courseRepository.findByIdAndEstablishmentId(request.courseId(), principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Course", request.courseId()));

        QuestionBankItem item = new QuestionBankItem();
        item.setEstablishmentId(principal.establishmentId());
        item.setCourseId(request.courseId());
        item.setTopic(request.topic().trim());
        item.setDifficulty(request.difficulty());
        item.setQuestionType(request.questionType());
        item.setPrompt(request.prompt().trim());
        item.setOptionsJson(objectMapper.writeValueAsString(request.options() == null ? List.of() : request.options()));
        item.setAnswerKeyJson(objectMapper.writeValueAsString(request.answerKey() == null ? Map.of() : request.answerKey()));
        item.setRubricText(request.rubricText());
        item.setPoints(request.points());
        item.setCreatedBy(principal.userId());
        return toQuestionResponse(questionRepository.save(item));
    }

    @Transactional(readOnly = true)
    public List<ExamSummaryResponse> listExams(AuthenticatedUser principal, UUID courseId) {
        List<Exam> exams = courseId != null
                ? examRepository.findAllByEstablishmentIdAndCourseIdOrderByOpensAtDesc(principal.establishmentId(), courseId)
                : examRepository.findAllByEstablishmentIdOrderByOpensAtDesc(principal.establishmentId());

        Map<UUID, Course> courses = courseRepository
                .findAllByEstablishmentIdOrderByCodeAscVersionNumberDesc(principal.establishmentId())
                .stream()
                .collect(Collectors.toMap(Course::getId, Function.identity()));

        Map<UUID, ExamAttempt> attemptsByExam = attemptRepository
                .findAllByEstablishmentIdAndLearnerId(principal.establishmentId(), principal.userId())
                .stream()
                .collect(Collectors.toMap(ExamAttempt::getExamId, Function.identity(), (a, b) -> a));

        LearnerEvaluationContext evalCtx = progressService.buildLearnerContext(principal.establishmentId(), principal.userId());
        Instant now = Instant.now();

        return exams.stream()
                .filter(e -> e.isPublished() || principal.canAuthorCurriculum())
                .map(e -> {
                    Course c = courses.get(e.getCourseId());
                    PrerequisiteRule rule = curriculumJsonCodec.readPrerequisiteRule(e.getPrerequisiteRuleJson());
                    PrerequisiteEvaluationResult eval = prerequisiteEvaluator.evaluate(rule, evalCtx);
                    ExamAttempt attempt = attemptsByExam.get(e.getId());
                    boolean open = !now.isBefore(e.getOpensAt()) && !now.isAfter(e.getClosesAt());
                    Double publishedScore = (attempt != null && e.isGradesPublished()) ? attempt.getFinalScore() : null;
                    return new ExamSummaryResponse(
                            e.getId(),
                            e.getCourseId(),
                            c != null ? c.getCode() : "",
                            c != null ? c.getTitle() : "",
                            e.getTitle(),
                            e.getDescription(),
                            e.getExamMode(),
                            e.getOpensAt(),
                            e.getClosesAt(),
                            e.getDurationMinutes(),
                            e.getMaxScore(),
                            e.isPublished(),
                            e.isDoubleBlindEnabled(),
                            e.isJuryValidated(),
                            e.isGradesPublished(),
                            e.getEncryptedSubjectPayload() != null && !e.getEncryptedSubjectPayload().isBlank(),
                            open,
                            eval.satisfied(),
                            eval.expression(),
                            attempt != null ? attempt.getId() : null,
                            attempt != null ? attempt.getStatus() : null,
                            publishedScore,
                            now
                    );
                })
                .toList();
    }

    @Transactional
    public ExamSummaryResponse createExam(AuthenticatedUser principal, CreateExamRequest request) {
        Course course = courseRepository.findByIdAndEstablishmentId(request.courseId(), principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Course", request.courseId()));

        if (!request.closesAt().isAfter(request.opensAt())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EXAM_WINDOW", "closesAt must be after opensAt.");
        }

        Exam exam = new Exam();
        exam.setEstablishmentId(principal.establishmentId());
        exam.setCourseId(course.getId());
        exam.setTitle(request.title().trim());
        exam.setDescription(request.description());
        exam.setExamMode(request.examMode());
        exam.setOpensAt(request.opensAt());
        exam.setClosesAt(request.closesAt());
        exam.setDurationMinutes(request.durationMinutes());
        exam.setMaxScore(request.maxScore() > 0 ? request.maxScore() : 20.0);
        SelectionPolicy policy = request.selectionPolicy() != null ? request.selectionPolicy() : new SelectionPolicy(2, 2, 1);
        exam.setSelectionPolicyJson(objectMapper.writeValueAsString(policy));
        exam.setShuffleQuestions(request.shuffleQuestions());
        exam.setShuffleOptions(request.shuffleOptions());
        exam.setEncryptedSubjectPayload(
                request.subjectInstructions() != null ? encryptionService.encrypt(request.subjectInstructions()) : null
        );
        exam.setPrerequisiteRuleJson(curriculumJsonCodec.writePrerequisiteRule(request.prerequisiteRule()));
        exam.setDoubleBlindEnabled(request.doubleBlindEnabled());
        exam.setPublished(true);
        exam.setCreatedBy(principal.userId());
        exam = examRepository.save(exam);

        Instant now = Instant.now();
        return new ExamSummaryResponse(
                exam.getId(), course.getId(), course.getCode(), course.getTitle(),
                exam.getTitle(), exam.getDescription(), exam.getExamMode(),
                exam.getOpensAt(), exam.getClosesAt(), exam.getDurationMinutes(), exam.getMaxScore(),
                exam.isPublished(), exam.isDoubleBlindEnabled(), exam.isJuryValidated(), exam.isGradesPublished(),
                exam.getEncryptedSubjectPayload() != null,
                !now.isBefore(exam.getOpensAt()) && !now.isAfter(exam.getClosesAt()),
                true, "", null, null, null, now
        );
    }

    /**
     * Critical academic rules enforced:
     * 1. Exam accessible ONLY within [opensAt, closesAt] window.
     * 2. Learner must be enrolled and satisfy compound prerequisites.
     * 3. Single unique attempt per learner; resuming restores exact shuffled order & saved answers
     *    WITHOUT ever resetting the authoritative server-side timer.
     */
    @Transactional
    public AccommodationResponse setAccommodation(
            AuthenticatedUser principal,
            UUID examId,
            SetAccommodationRequest request
    ) {
        Exam exam = examRepository.findByIdAndEstablishmentId(examId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Exam", examId));

        ExamAccommodation acc = accommodationRepository.findByExamIdAndLearnerId(exam.getId(), request.learnerId())
                .orElseGet(() -> {
                    ExamAccommodation fresh = new ExamAccommodation();
                    fresh.setEstablishmentId(principal.establishmentId());
                    fresh.setExamId(exam.getId());
                    fresh.setLearnerId(request.learnerId());
                    return fresh;
                });
        acc.setExtraMinutes(request.extraMinutes());
        acc.setReason(request.reason());
        acc = accommodationRepository.save(acc);

        return new AccommodationResponse(
                acc.getId(), acc.getExamId(), acc.getLearnerId(), acc.getExtraMinutes(), acc.getReason()
        );
    }

    @Transactional(readOnly = true)
    public List<AccommodationResponse> listAccommodations(AuthenticatedUser principal, UUID examId) {
        Exam exam = examRepository.findByIdAndEstablishmentId(examId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Exam", examId));
        return accommodationRepository.findAllByExamId(exam.getId()).stream()
                .map(a -> new AccommodationResponse(
                        a.getId(), a.getExamId(), a.getLearnerId(), a.getExtraMinutes(), a.getReason()
                ))
                .toList();
    }

    @Transactional
    public ExamAttemptSessionResponse startOrResumeAttempt(AuthenticatedUser principal, UUID examId) {
        Exam exam = examRepository.findByIdAndEstablishmentId(examId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Exam", examId));

        Instant now = Instant.now();
        var existingOpt = attemptRepository.findByExamIdAndLearnerId(exam.getId(), principal.userId());

        if (existingOpt.isPresent()) {
            ExamAttempt existing = existingOpt.get();
            if (existing.getStatus() == AttemptStatus.IN_PROGRESS && now.isAfter(existing.getEffectiveDeadlineAt())) {
                finalizeAttemptInternal(exam, existing, AttemptStatus.TIMED_OUT);
            }
            return buildSessionResponse(exam, existing, now);
        }

        // First-time start checks
        if (!exam.isPublished()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "EXAM_NOT_PUBLISHED", "This exam is not published.");
        }
        if (now.isBefore(exam.getOpensAt())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "EXAM_NOT_OPEN_YET",
                    "Exam subject is encrypted and locked until " + exam.getOpensAt());
        }
        if (now.isAfter(exam.getClosesAt())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "EXAM_WINDOW_CLOSED", "The exam window has closed.");
        }

        // Verify learner is actively enrolled (or completed) in the course
        var enrollment = enrollmentRepository.findByLearnerIdAndCourseId(principal.userId(), exam.getCourseId())
                .filter(e -> e.getStatus() == EnrollmentStatus.ACTIVE || e.getStatus() == EnrollmentStatus.COMPLETED);
        if (enrollment.isEmpty() && !principal.canAuthorCurriculum()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "NOT_ENROLLED",
                    "You must be actively enrolled in this course to take the exam.");
        }

        // Verify compound prerequisites
        LearnerEvaluationContext evalCtx = progressService.buildLearnerContext(principal.establishmentId(), principal.userId());
        PrerequisiteRule rule = curriculumJsonCodec.readPrerequisiteRule(exam.getPrerequisiteRuleJson());
        PrerequisiteEvaluationResult eval = prerequisiteEvaluator.evaluate(rule, evalCtx);
        if (!eval.satisfied() && !principal.canAuthorCurriculum()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "PREREQUISITES_NOT_MET",
                    "Exam prerequisites not satisfied: " + eval.expression());
        }

        // Weighted random draw from course Question Bank
        SelectionPolicy policy = objectMapper.readValue(exam.getSelectionPolicyJson(), SelectionPolicy.class);
        List<QuestionBankItem> drawn = drawWeightedQuestions(principal.establishmentId(), exam.getCourseId(), policy);
        if (drawn.isEmpty()) {
            throw new ApiException(HttpStatus.CONFLICT, "EMPTY_QUESTION_BANK", "No questions configured for this exam.");
        }
        if (exam.isShuffleQuestions()) {
            Collections.shuffle(drawn, SECURE_RANDOM);
        }

        List<UUID> questionOrder = drawn.stream().map(QuestionBankItem::getId).toList();
        Map<UUID, List<String>> optionOrderMap = new LinkedHashMap<>();
        for (QuestionBankItem q : drawn) {
            List<QuestionOption> opts = objectMapper.readValue(q.getOptionsJson(), OPTION_LIST_TYPE);
            List<String> optIds = new ArrayList<>(opts.stream().map(QuestionOption::id).toList());
            if (exam.isShuffleOptions() && optIds.size() > 1) {
                Collections.shuffle(optIds, SECURE_RANDOM);
            }
            optionOrderMap.put(q.getId(), optIds);
        }

        int accommodationExtraSeconds = accommodationRepository
                .findByExamIdAndLearnerId(exam.getId(), principal.userId())
                .map(ExamAccommodation::getExtraMinutes)
                .orElse(0) * 60;

        int baseDurationSeconds = exam.getDurationMinutes() * 60;
        Instant deadline = now.plusSeconds(baseDurationSeconds + (long) accommodationExtraSeconds);

        double maxPossiblePoints = drawn.stream().mapToDouble(QuestionBankItem::getPoints).sum();

        ExamAttempt attempt = new ExamAttempt();
        attempt.setEstablishmentId(principal.establishmentId());
        attempt.setExamId(exam.getId());
        attempt.setLearnerId(principal.userId());
        attempt.setStatus(AttemptStatus.IN_PROGRESS);
        attempt.setServerStartedAt(now);
        attempt.setBaseDurationSeconds(baseDurationSeconds);
        attempt.setAccommodationExtraSeconds(accommodationExtraSeconds);
        attempt.setProctorGrantedExtraSeconds(0);
        attempt.setEffectiveDeadlineAt(deadline);
        attempt.setQuestionOrderJson(objectMapper.writeValueAsString(questionOrder));
        attempt.setOptionOrderJson(objectMapper.writeValueAsString(optionOrderMap));
        attempt.setMaxPossiblePoints(maxPossiblePoints > 0 ? maxPossiblePoints : exam.getMaxScore());
        attempt.setGradingStatus(GradingStatus.PENDING);
        attempt.setLastActivityAt(now);
        attempt = attemptRepository.save(attempt);

        publishProctorEvent(exam.getId(), Map.of(
                "type", "CANDIDATE_JOINED",
                "attemptId", attempt.getId().toString(),
                "learnerId", principal.userId().toString(),
                "learnerName", principal.fullName(),
                "timestamp", now.toString()
        ));

        return buildSessionResponse(exam, attempt, now);
    }

    /**
     * High-throughput answer write (<200ms p95): writes straight to Redis AOF buffer.
     */
    @Transactional(readOnly = true)
    public SaveAnswerAckResponse saveSingleAnswer(
            AuthenticatedUser principal,
            UUID attemptId,
            SaveAnswerRequest request
    ) {
        return saveAnswersInternal(principal, attemptId, List.of(request));
    }

    /**
     * Resilient offline resync batch endpoint (used after a 90s network cut).
     */
    @Transactional(readOnly = true)
    public SaveAnswerAckResponse saveAnswersBatch(
            AuthenticatedUser principal,
            UUID attemptId,
            BatchSaveAnswersRequest request
    ) {
        return saveAnswersInternal(principal, attemptId, request.answers());
    }

    private SaveAnswerAckResponse saveAnswersInternal(
            AuthenticatedUser principal,
            UUID attemptId,
            List<SaveAnswerRequest> requests
    ) {
        ExamAttempt attempt = attemptRepository.findByIdAndEstablishmentId(attemptId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("ExamAttempt", attemptId));

        if (!attempt.getLearnerId().equals(principal.userId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "NOT_ATTEMPT_OWNER", "You do not own this exam attempt.");
        }
        if (attempt.getStatus() != AttemptStatus.IN_PROGRESS) {
            throw new ApiException(HttpStatus.CONFLICT, "ATTEMPT_ALREADY_FINALIZED",
                    "This exam attempt is already finalized (" + attempt.getStatus() + ").");
        }

        Instant now = Instant.now();
        Instant hardCutoff = attempt.getEffectiveDeadlineAt().plusSeconds(DEADLINE_NETWORK_GRACE_SECONDS);

        int accepted = 0;
        for (SaveAnswerRequest req : requests) {
            // Allow queued offline answers timestamped before deadline if within small network resync window,
            // while never extending the authoritative server deadline.
            boolean withinDeadline = !now.isAfter(hardCutoff)
                    || (req.clientSavedAt() != null && !req.clientSavedAt().isAfter(attempt.getEffectiveDeadlineAt())
                    && !now.isAfter(attempt.getEffectiveDeadlineAt().plusSeconds(120)));

            if (!withinDeadline) {
                continue;
            }
            String payloadJson = objectMapper.writeValueAsString(req.payload());
            redisBuffer.bufferAnswer(new ExamAnswerRedisBuffer.BufferedAnswerEntry(
                    principal.establishmentId(),
                    attempt.getId(),
                    req.questionId(),
                    payloadJson,
                    req.clientSavedAt() != null ? req.clientSavedAt() : now,
                    now,
                    req.responseTimeMs(),
                    req.clientSequence()
            ));
            accepted++;
        }

        long remaining = Math.max(0L, Duration.between(now, attempt.getEffectiveDeadlineAt()).getSeconds());
        return new SaveAnswerAckResponse(attempt.getId(), accepted, now, remaining, attempt.getStatus());
    }

    @Transactional
    public ExamAttemptSessionResponse submitAttempt(AuthenticatedUser principal, UUID attemptId) {
        ExamAttempt attempt = attemptRepository.findByIdAndEstablishmentId(attemptId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("ExamAttempt", attemptId));

        if (!attempt.getLearnerId().equals(principal.userId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "NOT_ATTEMPT_OWNER", "You do not own this exam attempt.");
        }
        Exam exam = examRepository.findByIdAndEstablishmentId(attempt.getExamId(), principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Exam", attempt.getExamId()));

        Instant now = Instant.now();
        if (attempt.getStatus() == AttemptStatus.IN_PROGRESS) {
            AttemptStatus finalStatus = now.isAfter(attempt.getEffectiveDeadlineAt().plusSeconds(DEADLINE_NETWORK_GRACE_SECONDS))
                    ? AttemptStatus.TIMED_OUT
                    : AttemptStatus.SUBMITTED;
            finalizeAttemptInternal(exam, attempt, finalStatus);
        }

        return buildSessionResponse(exam, attempt, now);
    }

    @Transactional
    public void finalizeAttemptInternal(Exam exam, ExamAttempt attempt, AttemptStatus finalStatus) {
        // Flush all Redis-buffered answers into PostgreSQL synchronously before grading
        redisBuffer.flushAttemptSync(attempt.getId());

        List<UUID> qIds = objectMapper.readValue(attempt.getQuestionOrderJson(), UUID_LIST_TYPE);
        Map<UUID, QuestionBankItem> questionsById = questionRepository.findAllByIdIn(qIds)
                .stream()
                .collect(Collectors.toMap(QuestionBankItem::getId, Function.identity()));
        List<ExamAnswer> answers = answerRepository.findAllByAttemptId(attempt.getId());
        Map<UUID, ExamAnswer> answersByQ = answers.stream()
                .collect(Collectors.toMap(ExamAnswer::getQuestionId, Function.identity(), (a, b) -> b));

        double rawAutoPoints = 0.0;
        boolean hasManualQuestions = false;

        for (UUID qId : qIds) {
            QuestionBankItem q = questionsById.get(qId);
            if (q == null) continue;
            if (!q.getQuestionType().isAutoGradable()) {
                hasManualQuestions = true;
                continue;
            }
            ExamAnswer ans = answersByQ.get(qId);
            if (ans != null) {
                Double pts = autoGraderService.gradeAnswer(q, ans.getAnswerPayloadJson());
                ans.setAutoPointsAwarded(pts != null ? pts : 0.0);
                answerRepository.save(ans);
                rawAutoPoints += ans.getAutoPointsAwarded();
            }
        }

        double maxPoints = attempt.getMaxPossiblePoints() > 0 ? attempt.getMaxPossiblePoints() : exam.getMaxScore();
        double scaledAutoScore = Math.round((rawAutoPoints / maxPoints) * exam.getMaxScore() * 100.0) / 100.0;

        attempt.setStatus(finalStatus);
        attempt.setSubmittedAt(Instant.now());
        attempt.setAutoScore(scaledAutoScore);
        if (!hasManualQuestions && !exam.isDoubleBlindEnabled()) {
            attempt.setFinalScore(scaledAutoScore);
            attempt.setGradingStatus(GradingStatus.AUTO_GRADED);
        } else {
            attempt.setFinalScore(scaledAutoScore);
            attempt.setGradingStatus(GradingStatus.UNDER_REVIEW);
        }
        attemptRepository.save(attempt);

        publishProctorEvent(exam.getId(), Map.of(
                "type", "CANDIDATE_SUBMITTED",
                "attemptId", attempt.getId().toString(),
                "learnerId", attempt.getLearnerId().toString(),
                "status", finalStatus.name(),
                "autoScore", scaledAutoScore,
                "timestamp", Instant.now().toString()
        ));
    }

    private List<QuestionBankItem> drawWeightedQuestions(UUID estId, UUID courseId, SelectionPolicy policy) {
        List<QuestionBankItem> all = questionRepository.findAllByEstablishmentIdAndCourseIdOrderByCreatedAtAsc(estId, courseId);
        List<QuestionBankItem> selected = new ArrayList<>();
        selected.addAll(pickRandom(all, Difficulty.EASY, policy.easyCount()));
        selected.addAll(pickRandom(all, Difficulty.MEDIUM, policy.mediumCount()));
        selected.addAll(pickRandom(all, Difficulty.HARD, policy.hardCount()));
        if (selected.isEmpty()) {
            return new ArrayList<>(all);
        }
        return selected;
    }

    private List<QuestionBankItem> pickRandom(List<QuestionBankItem> all, Difficulty diff, int count) {
        if (count <= 0) return List.of();
        List<QuestionBankItem> pool = new ArrayList<>(all.stream().filter(q -> q.getDifficulty() == diff).toList());
        Collections.shuffle(pool, SECURE_RANDOM);
        return pool.subList(0, Math.min(count, pool.size()));
    }

    private ExamAttemptSessionResponse buildSessionResponse(Exam exam, ExamAttempt attempt, Instant now) {
        List<UUID> qIds = objectMapper.readValue(attempt.getQuestionOrderJson(), UUID_LIST_TYPE);
        Map<UUID, List<String>> optionOrder = objectMapper.readValue(attempt.getOptionOrderJson(), OPTION_ORDER_TYPE);
        Map<UUID, QuestionBankItem> questionsById = questionRepository.findAllByIdIn(qIds)
                .stream()
                .collect(Collectors.toMap(QuestionBankItem::getId, Function.identity()));

        List<CandidateQuestionDto> candidateQuestions = new ArrayList<>();
        int idx = 1;
        for (UUID qId : qIds) {
            QuestionBankItem q = questionsById.get(qId);
            if (q == null) continue;
            List<QuestionOption> rawOpts = objectMapper.readValue(q.getOptionsJson(), OPTION_LIST_TYPE);
            Map<String, QuestionOption> optById = rawOpts.stream()
                    .collect(Collectors.toMap(QuestionOption::id, Function.identity(), (a, b) -> a));
            List<String> order = optionOrder.getOrDefault(qId, rawOpts.stream().map(QuestionOption::id).toList());
            List<QuestionOption> orderedOpts = order.stream()
                    .map(optById::get)
                    .filter(java.util.Objects::nonNull)
                    .toList();

            candidateQuestions.add(new CandidateQuestionDto(
                    q.getId(), idx++, q.getTopic(), q.getDifficulty(), q.getQuestionType(),
                    q.getPrompt(), orderedOpts, q.getPoints()
            ));
        }

        // Merge PostgreSQL + unflushed Redis buffer entries so zero answers are lost on resume
        Map<UUID, ExamAnswerRedisBuffer.BufferedAnswerEntry> merged = redisBuffer.getMergedAnswers(attempt.getId());
        Map<UUID, SavedAnswerDto> savedDtos = new LinkedHashMap<>();
        merged.forEach((qId, entry) -> savedDtos.put(qId, new SavedAnswerDto(
                qId,
                objectMapper.readValue(entry.answerPayloadJson(), MAP_TYPE),
                entry.clientSavedAt(),
                entry.serverReceivedAt(),
                entry.responseTimeMs(),
                entry.clientSequence()
        )));

        long remaining = attempt.getStatus() == AttemptStatus.IN_PROGRESS
                ? Math.max(0L, Duration.between(now, attempt.getEffectiveDeadlineAt()).getSeconds())
                : 0L;

        String instructions = exam.getEncryptedSubjectPayload() != null
                ? encryptionService.decrypt(exam.getEncryptedSubjectPayload())
                : "";

        Double publishedScore = exam.isGradesPublished() ? attempt.getFinalScore() : null;

        return new ExamAttemptSessionResponse(
                attempt.getId(),
                exam.getId(),
                exam.getTitle(),
                exam.getExamMode(),
                attempt.getStatus(),
                attempt.getGradingStatus(),
                instructions,
                attempt.getServerStartedAt(),
                attempt.getEffectiveDeadlineAt(),
                now,
                remaining,
                attempt.getAccommodationExtraSeconds(),
                attempt.getProctorGrantedExtraSeconds(),
                candidateQuestions,
                savedDtos,
                exam.getExamMode().name().equals("PRACTICE_QUIZ") || exam.isGradesPublished() ? attempt.getAutoScore() : null,
                publishedScore,
                exam.getMaxScore()
        );
    }

    private QuestionBankResponse toQuestionResponse(QuestionBankItem item) {
        return new QuestionBankResponse(
                item.getId(),
                item.getCourseId(),
                item.getTopic(),
                item.getDifficulty(),
                item.getQuestionType(),
                item.getPrompt(),
                objectMapper.readValue(item.getOptionsJson(), OPTION_LIST_TYPE),
                objectMapper.readValue(item.getAnswerKeyJson(), MAP_TYPE),
                item.getRubricText(),
                item.getPoints()
        );
    }

    private void publishProctorEvent(UUID examId, Object event) {
        try {
            messagingTemplate.convertAndSend("/topic/proctor." + examId, event);
        } catch (Exception ignored) {
        }
    }
}
