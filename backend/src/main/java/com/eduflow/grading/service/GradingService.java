package com.eduflow.grading.service;

import com.eduflow.auth.domain.Role;
import com.eduflow.auth.domain.User;
import com.eduflow.auth.repository.UserRepository;
import com.eduflow.auth.security.AuthenticatedUser;
import com.eduflow.auth.service.GroupService;
import com.eduflow.common.error.ApiException;
import com.eduflow.common.error.ResourceNotFoundException;
import com.eduflow.curriculum.repository.CourseRepository;
import com.eduflow.exam.domain.Exam;
import com.eduflow.exam.domain.ExamAttempt;
import com.eduflow.exam.domain.GradingStatus;
import com.eduflow.exam.repository.ExamAttemptRepository;
import com.eduflow.exam.repository.ExamRepository;
import com.eduflow.grading.api.GradingDtos.GradeFormulaResponse;
import com.eduflow.grading.api.GradingDtos.GradingReviewResponse;
import com.eduflow.grading.api.GradingDtos.RectificationResponse;
import com.eduflow.grading.api.GradingDtos.RectifyGradeRequest;
import com.eduflow.grading.api.GradingDtos.SubmissionGradeRow;
import com.eduflow.grading.api.GradingDtos.SubmitReviewRequest;
import com.eduflow.grading.api.GradingDtos.UpdateGradeFormulaRequest;
import com.eduflow.grading.domain.CourseGradeFormula;
import com.eduflow.grading.domain.GradeRectification;
import com.eduflow.grading.domain.GraderRoleSlot;
import com.eduflow.grading.domain.GradingReview;
import com.eduflow.grading.repository.CourseGradeFormulaRepository;
import com.eduflow.grading.repository.GradeRectificationRepository;
import com.eduflow.grading.repository.GradingReviewRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class GradingService {

    private static final double DOUBLE_BLIND_DIVERGENCE_RATIO = 0.10;

    private final ExamRepository examRepository;
    private final ExamAttemptRepository attemptRepository;
    private final GradingReviewRepository reviewRepository;
    private final GradeRectificationRepository rectificationRepository;
    private final CourseGradeFormulaRepository formulaRepository;
    private final CourseRepository courseRepository;
    private final UserRepository userRepository;
    private final GroupService groupService;

    public GradingService(
            ExamRepository examRepository,
            ExamAttemptRepository attemptRepository,
            GradingReviewRepository reviewRepository,
            GradeRectificationRepository rectificationRepository,
            CourseGradeFormulaRepository formulaRepository,
            CourseRepository courseRepository,
            UserRepository userRepository,
            GroupService groupService
    ) {
        this.examRepository = examRepository;
        this.attemptRepository = attemptRepository;
        this.reviewRepository = reviewRepository;
        this.rectificationRepository = rectificationRepository;
        this.formulaRepository = formulaRepository;
        this.courseRepository = courseRepository;
        this.userRepository = userRepository;
        this.groupService = groupService;
    }

    @Transactional(readOnly = true)
    public List<SubmissionGradeRow> listExamSubmissions(AuthenticatedUser principal, UUID examId) {
        Exam exam = examRepository.findByIdAndEstablishmentId(examId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Exam", examId));

        List<ExamAttempt> attempts = attemptRepository.findAllByExamIdOrderByServerStartedAtAsc(exam.getId());

        // Enforce strict instructor group isolation on grading rosters
        if (principal.role() == Role.INSTRUCTOR) {
            Set<UUID> allowedLearnerIds = groupService.getLearnerIdsAccessibleByInstructor(principal);
            attempts = attempts.stream()
                    .filter(a -> allowedLearnerIds.contains(a.getLearnerId()))
                    .toList();
        }

        List<UUID> learnerIds = attempts.stream().map(ExamAttempt::getLearnerId).distinct().toList();
        Map<UUID, User> usersById = learnerIds.isEmpty()
                ? Map.of()
                : userRepository.findAllByIdInAndEstablishmentId(learnerIds, principal.establishmentId())
                        .stream()
                        .collect(Collectors.toMap(User::getId, Function.identity()));

        List<UUID> attemptIds = attempts.stream().map(ExamAttempt::getId).toList();
        Map<UUID, List<GradingReview>> reviewsByAttempt = attemptIds.isEmpty()
                ? Map.of()
                : reviewRepository.findAllByAttemptIdIn(attemptIds).stream()
                        .collect(Collectors.groupingBy(GradingReview::getAttemptId));

        Map<UUID, List<GradeRectification>> rectsByAttempt = rectificationRepository
                .findAllByEstablishmentIdAndExamIdOrderByCreatedAtDesc(principal.establishmentId(), exam.getId())
                .stream()
                .collect(Collectors.groupingBy(GradeRectification::getAttemptId));

        return attempts.stream().map(attempt -> {
            User learner = usersById.get(attempt.getLearnerId());
            String name = learner != null ? learner.getFullName() : "Candidate";
            String email = learner != null ? learner.getEmail() : "";

            List<GradingReviewResponse> reviewDtos = reviewsByAttempt
                    .getOrDefault(attempt.getId(), List.of())
                    .stream()
                    .map(r -> new GradingReviewResponse(
                            r.getId(), r.getGraderId(), r.getGraderRoleSlot(),
                            r.getAwardedScore(), r.getRubricNotes(), r.getCreatedAt()
                    ))
                    .toList();

            List<RectificationResponse> rectDtos = rectsByAttempt
                    .getOrDefault(attempt.getId(), List.of())
                    .stream()
                    .map(rec -> toRectificationResponse(rec, name))
                    .toList();

            return new SubmissionGradeRow(
                    attempt.getId(),
                    attempt.getLearnerId(),
                    name,
                    email,
                    attempt.getStatus(),
                    attempt.getGradingStatus(),
                    attempt.getAutoScore(),
                    attempt.getFinalScore(),
                    exam.getMaxScore(),
                    exam.isGradesPublished(),
                    reviewDtos,
                    rectDtos
            );
        }).toList();
    }

    /**
     * Submits a grading review (assisted manual grading, double-blind GRADER_1 / GRADER_2, or ARBITRATOR).
     * Blocks silent mutation once grades are published (rectification workflow required instead).
     */
    @Transactional
    public SubmissionGradeRow submitReview(
            AuthenticatedUser principal,
            UUID attemptId,
            SubmitReviewRequest request
    ) {
        ExamAttempt attempt = attemptRepository.findByIdAndEstablishmentId(attemptId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("ExamAttempt", attemptId));
        Exam exam = examRepository.findByIdAndEstablishmentId(attempt.getExamId(), principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Exam", attempt.getExamId()));

        if (exam.isGradesPublished()) {
            throw new ApiException(HttpStatus.CONFLICT, "GRADES_ALREADY_PUBLISHED",
                    "Published grades cannot be overwritten directly; use the audited rectification workflow.");
        }
        if (request.awardedScore() > exam.getMaxScore()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "SCORE_EXCEEDS_MAX",
                    "Awarded score cannot exceed exam max score (" + exam.getMaxScore() + ").");
        }
        if (request.slot() == GraderRoleSlot.ARBITRATOR
                && principal.role() != Role.PEDAGOGICAL_MANAGER
                && principal.role() != Role.ADMIN) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ARBITRATION_RESTRICTED",
                    "Only a Pedagogical Manager or Admin may arbitrate discrepant double-blind grades.");
        }

        List<GradingReview> existingReviews = reviewRepository.findAllByAttemptIdOrderByCreatedAtAsc(attempt.getId());
        if (request.slot() == GraderRoleSlot.GRADER_2) {
            boolean sameAsGrader1 = existingReviews.stream()
                    .anyMatch(r -> r.getGraderRoleSlot() == GraderRoleSlot.GRADER_1
                            && r.getGraderId().equals(principal.userId()));
            if (sameAsGrader1) {
                throw new ApiException(HttpStatus.CONFLICT, "DOUBLE_BLIND_SAME_GRADER",
                        "GRADER_2 must be a different grader than GRADER_1 for double-blind integrity.");
            }
        }

        GradingReview review = reviewRepository.findByAttemptIdAndGraderRoleSlot(attempt.getId(), request.slot())
                .orElseGet(() -> {
                    GradingReview fresh = new GradingReview();
                    fresh.setEstablishmentId(principal.establishmentId());
                    fresh.setAttemptId(attempt.getId());
                    fresh.setGraderRoleSlot(request.slot());
                    return fresh;
                });
        review.setGraderId(principal.userId());
        review.setAwardedScore(request.awardedScore());
        review.setRubricNotes(request.rubricNotes());
        reviewRepository.save(review);

        recomputeAttemptGradingState(exam, attempt);
        return listExamSubmissions(principal, exam.getId()).stream()
                .filter(row -> row.attemptId().equals(attempt.getId()))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("ExamAttempt", attempt.getId()));
    }

    @Transactional
    public Map<String, Object> juryValidateAndPublish(AuthenticatedUser principal, UUID examId) {
        Exam exam = examRepository.findByIdAndEstablishmentId(examId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Exam", examId));

        List<ExamAttempt> attempts = attemptRepository.findAllByExamIdOrderByServerStartedAtAsc(exam.getId());
        boolean hasUnresolvedArbitration = attempts.stream()
                .anyMatch(a -> a.getGradingStatus() == GradingStatus.ARBITRATION_REQUIRED);
        if (hasUnresolvedArbitration) {
            throw new ApiException(HttpStatus.CONFLICT, "ARBITRATION_PENDING",
                    "All double-blind arbitration cases must be resolved before jury validation.");
        }

        Instant now = Instant.now();
        exam.setJuryValidated(true);
        exam.setJuryValidatedBy(principal.userId());
        exam.setJuryValidatedAt(now);
        exam.setGradesPublished(true);
        examRepository.save(exam);

        for (ExamAttempt attempt : attempts) {
            if (attempt.getFinalScore() == null && attempt.getAutoScore() != null) {
                attempt.setFinalScore(attempt.getAutoScore());
            }
            attempt.setGradingStatus(GradingStatus.PUBLISHED);
            attemptRepository.save(attempt);
        }

        return Map.of(
                "examId", exam.getId(),
                "juryValidated", true,
                "gradesPublished", true,
                "validatedAt", now.toString(),
                "publishedAttemptsCount", attempts.size()
        );
    }

    /**
     * Critical academic rule (CDC3 §6 & Acceptance Criterion 5):
     * Any modification to a published grade MUST create an immutable rectification audit entry
     * recording old_score, new_score, reason, author, and timestamp.
     */
    @Transactional
    public RectificationResponse rectifyPublishedGrade(
            AuthenticatedUser principal,
            UUID attemptId,
            RectifyGradeRequest request
    ) {
        ExamAttempt attempt = attemptRepository.findByIdAndEstablishmentId(attemptId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("ExamAttempt", attemptId));
        Exam exam = examRepository.findByIdAndEstablishmentId(attempt.getExamId(), principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Exam", attempt.getExamId()));

        if (!exam.isGradesPublished()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "GRADES_NOT_PUBLISHED",
                    "Use standard grading review before grades are published; rectification applies after publication.");
        }
        if (request.newScore() > exam.getMaxScore()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "SCORE_EXCEEDS_MAX",
                    "New score cannot exceed exam max score (" + exam.getMaxScore() + ").");
        }

        double oldScore = attempt.getFinalScore() != null ? attempt.getFinalScore() : 0.0;

        GradeRectification rect = new GradeRectification();
        rect.setEstablishmentId(principal.establishmentId());
        rect.setAttemptId(attempt.getId());
        rect.setExamId(exam.getId());
        rect.setLearnerId(attempt.getLearnerId());
        rect.setOldScore(oldScore);
        rect.setNewScore(request.newScore());
        rect.setReason(request.reason().trim());
        rect.setAuthorId(principal.userId());
        rect.setAuthorName(principal.fullName());
        rect = rectificationRepository.save(rect);

        attempt.setFinalScore(request.newScore());
        attemptRepository.save(attempt);

        String learnerName = userRepository.findById(attempt.getLearnerId())
                .map(User::getFullName)
                .orElse("Candidate");

        return toRectificationResponse(rect, learnerName);
    }

    @Transactional(readOnly = true)
    public List<RectificationResponse> listRectifications(AuthenticatedUser principal, UUID examId) {
        Exam exam = examRepository.findByIdAndEstablishmentId(examId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Exam", examId));

        List<GradeRectification> list = rectificationRepository
                .findAllByEstablishmentIdAndExamIdOrderByCreatedAtDesc(principal.establishmentId(), exam.getId());

        List<UUID> learnerIds = list.stream().map(GradeRectification::getLearnerId).distinct().toList();
        Map<UUID, User> users = learnerIds.isEmpty()
                ? Map.of()
                : userRepository.findAllByIdInAndEstablishmentId(learnerIds, principal.establishmentId())
                        .stream()
                        .collect(Collectors.toMap(User::getId, Function.identity()));

        return list.stream()
                .map(r -> toRectificationResponse(
                        r,
                        users.containsKey(r.getLearnerId()) ? users.get(r.getLearnerId()).getFullName() : "Candidate"
                ))
                .toList();
    }

    @Transactional(readOnly = true)
    public GradeFormulaResponse getCourseFormula(AuthenticatedUser principal, UUID courseId) {
        courseRepository.findByIdAndEstablishmentId(courseId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Course", courseId));

        return formulaRepository.findByCourseIdAndEstablishmentId(courseId, principal.establishmentId())
                .map(f -> new GradeFormulaResponse(
                        f.getCourseId(), f.getExamWeight(), f.getAssignmentWeight(), f.getParticipationWeight()
                ))
                .orElse(new GradeFormulaResponse(courseId, 0.60, 0.30, 0.10));
    }

    @Transactional
    public GradeFormulaResponse updateCourseFormula(
            AuthenticatedUser principal,
            UUID courseId,
            UpdateGradeFormulaRequest request
    ) {
        courseRepository.findByIdAndEstablishmentId(courseId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Course", courseId));

        double sum = request.examWeight() + request.assignmentWeight() + request.participationWeight();
        if (Math.abs(sum - 1.0) > 0.001) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_FORMULA_WEIGHTS",
                    "Formula weights must sum to 1.0 (got " + sum + ").");
        }

        CourseGradeFormula formula = formulaRepository
                .findByCourseIdAndEstablishmentId(courseId, principal.establishmentId())
                .orElseGet(() -> {
                    CourseGradeFormula fresh = new CourseGradeFormula();
                    fresh.setEstablishmentId(principal.establishmentId());
                    fresh.setCourseId(courseId);
                    return fresh;
                });
        formula.setExamWeight(request.examWeight());
        formula.setAssignmentWeight(request.assignmentWeight());
        formula.setParticipationWeight(request.participationWeight());
        formula = formulaRepository.save(formula);

        return new GradeFormulaResponse(
                formula.getCourseId(),
                formula.getExamWeight(),
                formula.getAssignmentWeight(),
                formula.getParticipationWeight()
        );
    }

    public double computeWeightedFinalGrade(
            double examScore,
            double assignmentScore,
            double participationScore,
            double examWeight,
            double assignmentWeight,
            double participationWeight
    ) {
        double weighted = (examScore * examWeight)
                + (assignmentScore * assignmentWeight)
                + (participationScore * participationWeight);
        return Math.round(weighted * 100.0) / 100.0;
    }

    private void recomputeAttemptGradingState(Exam exam, ExamAttempt attempt) {
        List<GradingReview> reviews = reviewRepository.findAllByAttemptIdOrderByCreatedAtAsc(attempt.getId());
        Map<GraderRoleSlot, GradingReview> bySlot = reviews.stream()
                .collect(Collectors.toMap(GradingReview::getGraderRoleSlot, Function.identity(), (a, b) -> b));

        if (bySlot.containsKey(GraderRoleSlot.ARBITRATOR)) {
            double finalScore = bySlot.get(GraderRoleSlot.ARBITRATOR).getAwardedScore();
            attempt.setManualScore(finalScore);
            attempt.setFinalScore(finalScore);
            attempt.setGradingStatus(GradingStatus.GRADED);
        } else if (exam.isDoubleBlindEnabled()) {
            GradingReview g1 = bySlot.get(GraderRoleSlot.GRADER_1);
            GradingReview g2 = bySlot.get(GraderRoleSlot.GRADER_2);
            if (g1 != null && g2 != null) {
                double diff = Math.abs(g1.getAwardedScore() - g2.getAwardedScore());
                double threshold = exam.getMaxScore() * DOUBLE_BLIND_DIVERGENCE_RATIO;
                if (diff > threshold) {
                    attempt.setGradingStatus(GradingStatus.ARBITRATION_REQUIRED);
                } else {
                    double avg = Math.round(((g1.getAwardedScore() + g2.getAwardedScore()) / 2.0) * 100.0) / 100.0;
                    attempt.setManualScore(avg);
                    attempt.setFinalScore(avg);
                    attempt.setGradingStatus(GradingStatus.GRADED);
                }
            } else {
                attempt.setGradingStatus(GradingStatus.UNDER_REVIEW);
            }
        } else if (bySlot.containsKey(GraderRoleSlot.GRADER_1)) {
            double score = bySlot.get(GraderRoleSlot.GRADER_1).getAwardedScore();
            attempt.setManualScore(score);
            attempt.setFinalScore(score);
            attempt.setGradingStatus(GradingStatus.GRADED);
        }

        attemptRepository.save(attempt);
    }

    private RectificationResponse toRectificationResponse(GradeRectification r, String learnerName) {
        return new RectificationResponse(
                r.getId(), r.getAttemptId(), r.getExamId(), r.getLearnerId(), learnerName,
                r.getOldScore(), r.getNewScore(), r.getReason(),
                r.getAuthorId(), r.getAuthorName(), r.getCreatedAt()
        );
    }
}
