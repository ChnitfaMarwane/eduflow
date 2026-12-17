package com.eduflow.grading.service;

import com.eduflow.auth.domain.Role;
import com.eduflow.auth.domain.User;
import com.eduflow.auth.repository.UserRepository;
import com.eduflow.auth.security.AuthenticatedUser;
import com.eduflow.auth.service.GroupService;
import com.eduflow.common.error.ApiException;
import com.eduflow.curriculum.repository.CourseRepository;
import com.eduflow.exam.domain.Exam;
import com.eduflow.exam.domain.ExamAttempt;
import com.eduflow.exam.domain.GradingStatus;
import com.eduflow.exam.repository.ExamAttemptRepository;
import com.eduflow.exam.repository.ExamRepository;
import com.eduflow.grading.api.GradingDtos.RectifyGradeRequest;
import com.eduflow.grading.api.GradingDtos.SubmitReviewRequest;
import com.eduflow.grading.domain.GradeRectification;
import com.eduflow.grading.domain.GraderRoleSlot;
import com.eduflow.grading.domain.GradingReview;
import com.eduflow.grading.repository.CourseGradeFormulaRepository;
import com.eduflow.grading.repository.GradeRectificationRepository;
import com.eduflow.grading.repository.GradingReviewRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class GradingServiceTest {

    @Mock private ExamRepository examRepository;
    @Mock private ExamAttemptRepository attemptRepository;
    @Mock private GradingReviewRepository reviewRepository;
    @Mock private GradeRectificationRepository rectificationRepository;
    @Mock private CourseGradeFormulaRepository formulaRepository;
    @Mock private CourseRepository courseRepository;
    @Mock private UserRepository userRepository;
    @Mock private GroupService groupService;

    private GradingService gradingService;

    private final UUID estId = UUID.randomUUID();
    private final UUID examId = UUID.randomUUID();
    private final UUID attemptId = UUID.randomUUID();
    private final UUID learnerId = UUID.randomUUID();
    private final UUID grader1Id = UUID.randomUUID();
    private final UUID grader2Id = UUID.randomUUID();
    private final UUID managerId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        gradingService = new GradingService(
                examRepository, attemptRepository, reviewRepository, rectificationRepository,
                formulaRepository, courseRepository, userRepository, groupService
        );
    }

    @Test
    @DisplayName("Triggers ARBITRATION_REQUIRED when GRADER_1 and GRADER_2 diverge by >10% of maxScore")
    void doubleBlindDivergenceTriggersArbitration() {
        Exam exam = makeExam(true, false);
        ExamAttempt attempt = makeAttempt();

        List<GradingReview> storedReviews = new ArrayList<>();
        GradingReview r1 = new GradingReview();
        r1.setAttemptId(attemptId);
        r1.setGraderId(grader1Id);
        r1.setGraderRoleSlot(GraderRoleSlot.GRADER_1);
        r1.setAwardedScore(11.0);
        storedReviews.add(r1);

        when(attemptRepository.findByIdAndEstablishmentId(attemptId, estId)).thenReturn(Optional.of(attempt));
        when(examRepository.findByIdAndEstablishmentId(examId, estId)).thenReturn(Optional.of(exam));
        when(reviewRepository.findAllByAttemptIdOrderByCreatedAtAsc(attemptId)).thenAnswer(inv -> List.copyOf(storedReviews));
        when(reviewRepository.findByAttemptIdAndGraderRoleSlot(attemptId, GraderRoleSlot.GRADER_2)).thenReturn(Optional.empty());
        when(reviewRepository.save(any(GradingReview.class))).thenAnswer(inv -> {
            GradingReview saved = inv.getArgument(0);
            storedReviews.add(saved);
            return saved;
        });
        when(attemptRepository.save(any(ExamAttempt.class))).thenAnswer(inv -> inv.getArgument(0));
        when(attemptRepository.findAllByExamIdOrderByServerStartedAtAsc(examId)).thenReturn(List.of(attempt));
        when(userRepository.findAllByIdInAndEstablishmentId(any(), any())).thenReturn(List.of());
        when(reviewRepository.findAllByAttemptIdIn(any())).thenReturn(storedReviews);
        when(rectificationRepository.findAllByEstablishmentIdAndExamIdOrderByCreatedAtDesc(estId, examId)).thenReturn(List.of());

        AuthenticatedUser grader2 = new AuthenticatedUser(grader2Id, estId, "g2@eduflow.dev", "Grader Two", Role.PEDAGOGICAL_MANAGER);
        var row = gradingService.submitReview(grader2, attemptId, new SubmitReviewRequest(GraderRoleSlot.GRADER_2, 16.0, "Higher rubric mark"));

        assertThat(row.gradingStatus()).isEqualTo(GradingStatus.ARBITRATION_REQUIRED);

        // Same grader attempting GRADER_2 must be rejected
        AuthenticatedUser sameGrader = new AuthenticatedUser(grader1Id, estId, "g1@eduflow.dev", "Grader One", Role.PEDAGOGICAL_MANAGER);
        assertThatThrownBy(() -> gradingService.submitReview(sameGrader, attemptId, new SubmitReviewRequest(GraderRoleSlot.GRADER_2, 12.0, "dup")))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("different grader");
    }

    @Test
    @DisplayName("Creates immutable audit trail when rectifying a published grade")
    void rectifiesPublishedGradeWithAuditTrail() {
        Exam exam = makeExam(false, true);
        ExamAttempt attempt = makeAttempt();
        attempt.setFinalScore(14.0);
        attempt.setGradingStatus(GradingStatus.PUBLISHED);

        when(attemptRepository.findByIdAndEstablishmentId(attemptId, estId)).thenReturn(Optional.of(attempt));
        when(examRepository.findByIdAndEstablishmentId(examId, estId)).thenReturn(Optional.of(exam));
        when(rectificationRepository.save(any(GradeRectification.class))).thenAnswer(inv -> inv.getArgument(0));
        when(attemptRepository.save(any(ExamAttempt.class))).thenAnswer(inv -> inv.getArgument(0));
        User learner = new User();
        learner.setFullName("Amine Benali");
        when(userRepository.findById(learnerId)).thenReturn(Optional.of(learner));

        AuthenticatedUser manager = new AuthenticatedUser(managerId, estId, "manager@eduflow.dev", "Prof. Karim", Role.PEDAGOGICAL_MANAGER);
        var rect = gradingService.rectifyPublishedGrade(manager, attemptId, new RectifyGradeRequest(15.5, "Jury re-evaluation of Q5 rubric"));

        assertThat(rect.oldScore()).isEqualTo(14.0);
        assertThat(rect.newScore()).isEqualTo(15.5);
        assertThat(rect.reason()).isEqualTo("Jury re-evaluation of Q5 rubric");
        assertThat(rect.authorName()).isEqualTo("Prof. Karim");
        assertThat(attempt.getFinalScore()).isEqualTo(15.5);
    }

    @Test
    @DisplayName("Computes weighted course grade accurately")
    void computesWeightedCourseGrade() {
        double result = gradingService.computeWeightedFinalGrade(16.0, 14.0, 18.0, 0.60, 0.30, 0.10);
        assertThat(result).isEqualTo(15.6);
    }

    private Exam makeExam(boolean doubleBlind, boolean published) {
        Exam e = new Exam();
        setEntityId(e, examId);
        e.setEstablishmentId(estId);
        e.setMaxScore(20.0);
        e.setDoubleBlindEnabled(doubleBlind);
        e.setGradesPublished(published);
        return e;
    }

    private ExamAttempt makeAttempt() {
        ExamAttempt a = new ExamAttempt();
        setEntityId(a, attemptId);
        a.setEstablishmentId(estId);
        a.setExamId(examId);
        a.setLearnerId(learnerId);
        return a;
    }

    private void setEntityId(Object entity, UUID id) {
        try {
            var field = com.eduflow.common.model.BaseEntity.class.getDeclaredField("id");
            field.setAccessible(true);
            field.set(entity, id);
        } catch (Exception ex) {
            throw new RuntimeException(ex);
        }
    }
}
