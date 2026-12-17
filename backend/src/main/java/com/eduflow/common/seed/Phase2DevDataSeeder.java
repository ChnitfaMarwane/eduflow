package com.eduflow.common.seed;

import com.eduflow.auth.domain.Establishment;
import com.eduflow.auth.domain.User;
import com.eduflow.auth.repository.EstablishmentRepository;
import com.eduflow.auth.repository.UserRepository;
import com.eduflow.curriculum.domain.Course;
import com.eduflow.curriculum.repository.CourseRepository;
import com.eduflow.exam.api.ExamDtos.QuestionOption;
import com.eduflow.exam.api.ExamDtos.SelectionPolicy;
import com.eduflow.exam.domain.AttemptStatus;
import com.eduflow.exam.domain.Difficulty;
import com.eduflow.exam.domain.Exam;
import com.eduflow.exam.domain.ExamAccommodation;
import com.eduflow.exam.domain.ExamAnswer;
import com.eduflow.exam.domain.ExamAttempt;
import com.eduflow.exam.domain.ExamMode;
import com.eduflow.exam.domain.GradingStatus;
import com.eduflow.exam.domain.QuestionBankItem;
import com.eduflow.exam.domain.QuestionType;
import com.eduflow.exam.repository.ExamAccommodationRepository;
import com.eduflow.exam.repository.ExamAnswerRepository;
import com.eduflow.exam.repository.ExamAttemptRepository;
import com.eduflow.exam.repository.ExamRepository;
import com.eduflow.exam.repository.QuestionBankRepository;
import com.eduflow.exam.service.ExamEncryptionService;
import com.eduflow.grading.domain.CourseGradeFormula;
import com.eduflow.grading.repository.CourseGradeFormulaRepository;
import com.eduflow.proctoring.domain.IncidentSeverity;
import com.eduflow.proctoring.domain.IncidentType;
import com.eduflow.proctoring.domain.ProctorAnnouncement;
import com.eduflow.proctoring.domain.ProctoringIncident;
import com.eduflow.proctoring.repository.ProctorAnnouncementRepository;
import com.eduflow.proctoring.repository.ProctoringIncidentRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.ObjectMapper;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Idempotent Phase 2 dev data seeder:
 * - Concise Question Bank items for CS101 (EN) and CS102 (FR)
 * - Official proctored & practice exams with AES-256-GCM encrypted subjects
 * - Extra-time accommodation for accessibility
 * - Weighted final grade formulas
 * - Sample submitted candidate attempt & proctoring event for live radar/grading demos
 */
@Component
@Order(2)
@ConditionalOnProperty(name = "eduflow.seed.enabled", havingValue = "true")
public class Phase2DevDataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(Phase2DevDataSeeder.class);

    private final EstablishmentRepository establishmentRepository;
    private final UserRepository userRepository;
    private final CourseRepository courseRepository;
    private final QuestionBankRepository questionRepository;
    private final ExamRepository examRepository;
    private final ExamAccommodationRepository accommodationRepository;
    private final ExamAttemptRepository attemptRepository;
    private final ExamAnswerRepository answerRepository;
    private final ProctoringIncidentRepository incidentRepository;
    private final ProctorAnnouncementRepository announcementRepository;
    private final CourseGradeFormulaRepository formulaRepository;
    private final ExamEncryptionService encryptionService;
    private final ObjectMapper objectMapper;

    public Phase2DevDataSeeder(
            EstablishmentRepository establishmentRepository,
            UserRepository userRepository,
            CourseRepository courseRepository,
            QuestionBankRepository questionRepository,
            ExamRepository examRepository,
            ExamAccommodationRepository accommodationRepository,
            ExamAttemptRepository attemptRepository,
            ExamAnswerRepository answerRepository,
            ProctoringIncidentRepository incidentRepository,
            ProctorAnnouncementRepository announcementRepository,
            CourseGradeFormulaRepository formulaRepository,
            ExamEncryptionService encryptionService,
            ObjectMapper objectMapper
    ) {
        this.establishmentRepository = establishmentRepository;
        this.userRepository = userRepository;
        this.courseRepository = courseRepository;
        this.questionRepository = questionRepository;
        this.examRepository = examRepository;
        this.accommodationRepository = accommodationRepository;
        this.attemptRepository = attemptRepository;
        this.answerRepository = answerRepository;
        this.incidentRepository = incidentRepository;
        this.announcementRepository = announcementRepository;
        this.formulaRepository = formulaRepository;
        this.encryptionService = encryptionService;
        this.objectMapper = objectMapper;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        Establishment mainEst = establishmentRepository.findByCode("EDUFLOW-MAIN").orElse(null);
        if (mainEst == null || examRepository.existsByEstablishmentId(mainEst.getId())) {
            return;
        }

        Course cs101 = courseRepository.findTopByEstablishmentIdAndStableKeyOrderByVersionNumberDesc(mainEst.getId(), "CS101").orElse(null);
        Course cs102 = courseRepository.findTopByEstablishmentIdAndStableKeyOrderByVersionNumberDesc(mainEst.getId(), "CS102").orElse(null);
        User instructor = userRepository.findByEstablishmentIdAndEmailIgnoreCase(mainEst.getId(), "instructor@eduflow.dev").orElse(null);
        User proctor = userRepository.findByEstablishmentIdAndEmailIgnoreCase(mainEst.getId(), "proctor@eduflow.dev").orElse(null);
        User learner2 = userRepository.findByEstablishmentIdAndEmailIgnoreCase(mainEst.getId(), "learner2@eduflow.dev").orElse(null);

        if (cs101 == null || cs102 == null || instructor == null) {
            log.warn("Skipping Phase 2 seed: Phase 1 base courses or instructor missing.");
            return;
        }

        log.info("Seeding EduFlow Phase 2 exam engine, question bank, proctoring, and grading data...");

        // --- CS101 (English) Question Bank ---
        QuestionBankItem q1 = saveQuestion(mainEst.getId(), cs101.getId(), instructor.getId(),
                "Complexity", Difficulty.EASY, QuestionType.SINGLE_CHOICE,
                "Which lookup time complexity does a balanced hash map provide on average?",
                List.of(
                        new QuestionOption("a", "O(1)"),
                        new QuestionOption("b", "O(n)"),
                        new QuestionOption("c", "O(n log n)"),
                        new QuestionOption("d", "O(2^n)")
                ),
                Map.of("correctOptionId", "a"),
                null, 3.0);

        QuestionBankItem q2 = saveQuestion(mainEst.getId(), cs101.getId(), instructor.getId(),
                "Graphs", Difficulty.EASY, QuestionType.TRUE_FALSE,
                "Breadth-First Search uses a FIFO queue to explore nodes level by level.",
                List.of(
                        new QuestionOption("true", "True"),
                        new QuestionOption("false", "False")
                ),
                Map.of("correctOptionId", "true"),
                null, 2.0);

        QuestionBankItem q3 = saveQuestion(mainEst.getId(), cs101.getId(), instructor.getId(),
                "Sorting", Difficulty.MEDIUM, QuestionType.MULTIPLE_CHOICE,
                "Select all sorting algorithms with worst-case O(n log n) time complexity.",
                List.of(
                        new QuestionOption("merge", "Merge Sort"),
                        new QuestionOption("heap", "Heap Sort"),
                        new QuestionOption("bubble", "Bubble Sort"),
                        new QuestionOption("insert", "Insertion Sort")
                ),
                Map.of("correctOptionIds", List.of("merge", "heap")),
                null, 4.0);

        QuestionBankItem q4 = saveQuestion(mainEst.getId(), cs101.getId(), instructor.getId(),
                "Data Structures", Difficulty.MEDIUM, QuestionType.FILL_IN_BLANK,
                "A queue follows the ____ ordering principle (4-letter acronym).",
                List.of(),
                Map.of("acceptedAnswers", List.of("fifo")),
                null, 3.0);

        QuestionBankItem q5 = saveQuestion(mainEst.getId(), cs101.getId(), instructor.getId(),
                "Design Analysis", Difficulty.HARD, QuestionType.FREE_TEXT,
                "In 2-3 sentences, explain why topological sort requires an acyclic directed graph.",
                List.of(),
                Map.of(),
                "Award full marks if the response links cycles to unresolvable dependency order.", 5.0);

        QuestionBankItem q6 = saveQuestion(mainEst.getId(), cs101.getId(), instructor.getId(),
                "Coding", Difficulty.HARD, QuestionType.CODE,
                "Write a short Java or pseudocode function returning the sum of positive integers in an array.",
                List.of(),
                Map.of(),
                "Check loop bounds and positive filter condition (> 0).", 3.0);

        // --- CS102 (French) Question Bank ---
        saveQuestion(mainEst.getId(), cs102.getId(), instructor.getId(),
                "Normalisation", Difficulty.EASY, QuestionType.SINGLE_CHOICE,
                "Quelle forme normale supprime les dépendances transitives entre attributs non-clés ?",
                List.of(
                        new QuestionOption("a", "3FN"),
                        new QuestionOption("b", "1FN"),
                        new QuestionOption("c", "0FN")
                ),
                Map.of("correctOptionId", "a"),
                null, 4.0);

        saveQuestion(mainEst.getId(), cs102.getId(), instructor.getId(),
                "Transactions", Difficulty.EASY, QuestionType.TRUE_FALSE,
                "Le mécanisme MVCC de PostgreSQL permet aux lectures concurrentes de ne pas bloquer les écritures.",
                List.of(
                        new QuestionOption("true", "Vrai"),
                        new QuestionOption("false", "Faux")
                ),
                Map.of("correctOptionId", "true"),
                null, 3.0);

        saveQuestion(mainEst.getId(), cs102.getId(), instructor.getId(),
                "Indexation", Difficulty.MEDIUM, QuestionType.MATCHING,
                "Associez chaque propriété ACID à son rôle principal.",
                List.of(
                        new QuestionOption("A", "Atomicité"),
                        new QuestionOption("I", "Isolation"),
                        new QuestionOption("D", "Durabilité")
                ),
                Map.of("pairs", Map.of("A", "tout-ou-rien", "I", "concurrence", "D", "persistance")),
                null, 6.0);

        saveQuestion(mainEst.getId(), cs102.getId(), instructor.getId(),
                "SQL Avancé", Difficulty.HARD, QuestionType.FREE_TEXT,
                "Expliquez brièvement pourquoi un index composite suit la règle du préfixe le plus à gauche.",
                List.of(),
                Map.of(),
                "Mentionner l'ordre lexicographique de l'arbre B-Tree.", 7.0);

        // --- Seed Weighted Course Grade Formulas ---
        saveFormula(mainEst.getId(), cs101.getId(), 0.60, 0.30, 0.10);
        saveFormula(mainEst.getId(), cs102.getId(), 0.50, 0.35, 0.15);

        // --- Seed Exams ---
        Instant now = Instant.now();
        Exam cs101Midterm = saveExam(
                mainEst.getId(), cs101.getId(), instructor.getId(),
                "CS-101 Official Proctored Midterm",
                "High-stakes proctored midterm with randomized questions, AES-GCM subject encryption, and double-blind grading.",
                ExamMode.OFFICIAL_PROCTORED,
                now.minus(1, ChronoUnit.DAYS),
                now.plus(30, ChronoUnit.DAYS),
                45, 20.0,
                new SelectionPolicy(2, 2, 1),
                true, true, true,
                "Official Exam Rules: Stay in Fullscreen Focus Mode. Answers autosave every 10 seconds and queue offline if disconnected."
        );

        Exam cs102Final = saveExam(
                mainEst.getId(), cs102.getId(), instructor.getId(),
                "CS-102 Examen Final SQL & ACID",
                "Examen officiel en français avec double correction anonyme et surveillance temps réel.",
                ExamMode.OFFICIAL_PROCTORED,
                now.minus(1, ChronoUnit.DAYS),
                now.plus(30, ChronoUnit.DAYS),
                60, 20.0,
                new SelectionPolicy(2, 1, 1),
                true, true, true,
                "Consignes officielles : restez en mode plein écran. Sauvegarde automatique toutes les 10 secondes."
        );

        saveExam(
                mainEst.getId(), cs101.getId(), instructor.getId(),
                "CS-101 Quick Readiness Practice",
                "Unproctored self-check quiz drawing directly from the CS-101 question bank.",
                ExamMode.PRACTICE_QUIZ,
                now.minus(1, ChronoUnit.DAYS),
                now.plus(60, ChronoUnit.DAYS),
                20, 20.0,
                new SelectionPolicy(2, 1, 0),
                true, true, false,
                "Practice mode: instant auto-grading score shown right after submission."
        );

        // Accessibility accommodation (+15 min for learner2 on CS-102 exam)
        if (learner2 != null) {
            ExamAccommodation acc = new ExamAccommodation();
            acc.setEstablishmentId(mainEst.getId());
            acc.setExamId(cs102Final.getId());
            acc.setLearnerId(learner2.getId());
            acc.setExtraMinutes(15);
            acc.setReason("Approved extra-time accommodation (+25%)");
            accommodationRepository.save(acc);

            // Sample completed attempt for learner2 on CS-101 Midterm so Proctor Radar & Grading show live data
            ExamAttempt sampleAttempt = new ExamAttempt();
            sampleAttempt.setEstablishmentId(mainEst.getId());
            sampleAttempt.setExamId(cs101Midterm.getId());
            sampleAttempt.setLearnerId(learner2.getId());
            sampleAttempt.setStatus(AttemptStatus.SUBMITTED);
            sampleAttempt.setServerStartedAt(now.minus(50, ChronoUnit.MINUTES));
            sampleAttempt.setBaseDurationSeconds(45 * 60);
            sampleAttempt.setEffectiveDeadlineAt(now.minus(5, ChronoUnit.MINUTES));
            sampleAttempt.setSubmittedAt(now.minus(10, ChronoUnit.MINUTES));
            sampleAttempt.setQuestionOrderJson(objectMapper.writeValueAsString(
                    List.of(q1.getId(), q2.getId(), q3.getId(), q4.getId(), q5.getId())
            ));
            sampleAttempt.setOptionOrderJson("{}");
            sampleAttempt.setAutoScore(14.12);
            sampleAttempt.setFinalScore(14.12);
            sampleAttempt.setMaxPossiblePoints(17.0);
            sampleAttempt.setGradingStatus(GradingStatus.UNDER_REVIEW);
            sampleAttempt.setLastActivityAt(now.minus(10, ChronoUnit.MINUTES));
            sampleAttempt = attemptRepository.save(sampleAttempt);

            saveAnswer(mainEst.getId(), sampleAttempt.getId(), q1.getId(), Map.of("selectedOptionId", "a"), 11_000L, 1L, 3.0);
            saveAnswer(mainEst.getId(), sampleAttempt.getId(), q2.getId(), Map.of("selectedOptionId", "true"), 8_400L, 2L, 2.0);
            saveAnswer(mainEst.getId(), sampleAttempt.getId(), q3.getId(), Map.of("selectedOptionIds", List.of("merge", "heap")), 19_200L, 3L, 4.0);
            saveAnswer(mainEst.getId(), sampleAttempt.getId(), q4.getId(), Map.of("text", "FIFO"), 7_500L, 4L, 3.0);
            saveAnswer(mainEst.getId(), sampleAttempt.getId(), q5.getId(),
                    Map.of("text", "A cycle creates circular dependencies so no valid linear ordering exists for the vertices."),
                    34_000L, 5L, null);

            ProctoringIncident inc = new ProctoringIncident();
            inc.setEstablishmentId(mainEst.getId());
            inc.setExamId(cs101Midterm.getId());
            inc.setAttemptId(sampleAttempt.getId());
            inc.setLearnerId(learner2.getId());
            inc.setIncidentType(IncidentType.FOCUS_LOSS);
            inc.setSeverity(IncidentSeverity.MEDIUM);
            inc.setDetails("Window focus lost briefly (2s)");
            inc.setClientTimestamp(now.minus(25, ChronoUnit.MINUTES));
            inc.setServerTimestamp(now.minus(25, ChronoUnit.MINUTES));
            incidentRepository.save(inc);
        }

        if (proctor != null) {
            ProctorAnnouncement ann = new ProctorAnnouncement();
            ann.setEstablishmentId(mainEst.getId());
            ann.setExamId(cs101Midterm.getId());
            ann.setProctorId(proctor.getId());
            ann.setMessage("Welcome to the CS-101 Midterm. Server timer is authoritative; stay in fullscreen.");
            announcementRepository.save(ann);
        }

        log.info("EduFlow Phase 2 dev seed data created successfully.");
    }

    private QuestionBankItem saveQuestion(
            UUID estId, UUID courseId, UUID createdBy,
            String topic, Difficulty difficulty, QuestionType type, String prompt,
            List<QuestionOption> options, Map<String, Object> answerKey, String rubric, double points
    ) {
        QuestionBankItem q = new QuestionBankItem();
        q.setEstablishmentId(estId);
        q.setCourseId(courseId);
        q.setTopic(topic);
        q.setDifficulty(difficulty);
        q.setQuestionType(type);
        q.setPrompt(prompt);
        q.setOptionsJson(objectMapper.writeValueAsString(options));
        q.setAnswerKeyJson(objectMapper.writeValueAsString(answerKey));
        q.setRubricText(rubric);
        q.setPoints(points);
        q.setCreatedBy(createdBy);
        return questionRepository.save(q);
    }

    private Exam saveExam(
            UUID estId, UUID courseId, UUID createdBy,
            String title, String description, ExamMode mode,
            Instant opensAt, Instant closesAt, int durationMinutes, double maxScore,
            SelectionPolicy policy, boolean shuffleQ, boolean shuffleO, boolean doubleBlind,
            String instructions
    ) {
        Exam e = new Exam();
        e.setEstablishmentId(estId);
        e.setCourseId(courseId);
        e.setTitle(title);
        e.setDescription(description);
        e.setExamMode(mode);
        e.setOpensAt(opensAt);
        e.setClosesAt(closesAt);
        e.setDurationMinutes(durationMinutes);
        e.setMaxScore(maxScore);
        e.setSelectionPolicyJson(objectMapper.writeValueAsString(policy));
        e.setShuffleQuestions(shuffleQ);
        e.setShuffleOptions(shuffleO);
        e.setDoubleBlindEnabled(doubleBlind);
        e.setEncryptedSubjectPayload(encryptionService.encrypt(instructions));
        e.setPublished(true);
        e.setCreatedBy(createdBy);
        return examRepository.save(e);
    }

    private void saveFormula(UUID estId, UUID courseId, double examW, double assignW, double partW) {
        if (formulaRepository.findByCourseIdAndEstablishmentId(courseId, estId).isPresent()) {
            return;
        }
        CourseGradeFormula f = new CourseGradeFormula();
        f.setEstablishmentId(estId);
        f.setCourseId(courseId);
        f.setExamWeight(examW);
        f.setAssignmentWeight(assignW);
        f.setParticipationWeight(partW);
        formulaRepository.save(f);
    }

    private void saveAnswer(
            UUID estId, UUID attemptId, UUID questionId,
            Map<String, Object> payload, long responseTimeMs, long seq, Double autoPoints
    ) {
        ExamAnswer a = new ExamAnswer();
        a.setEstablishmentId(estId);
        a.setAttemptId(attemptId);
        a.setQuestionId(questionId);
        a.setAnswerPayloadJson(objectMapper.writeValueAsString(payload));
        a.setClientSavedAt(Instant.now().minus(12, ChronoUnit.MINUTES));
        a.setServerReceivedAt(Instant.now().minus(12, ChronoUnit.MINUTES));
        a.setResponseTimeMs(responseTimeMs);
        a.setClientSequence(seq);
        a.setAutoPointsAwarded(autoPoints);
        answerRepository.save(a);
    }
}
