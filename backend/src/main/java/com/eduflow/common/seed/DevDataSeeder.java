package com.eduflow.common.seed;

import com.eduflow.auth.domain.Establishment;
import com.eduflow.auth.domain.GroupInstructor;
import com.eduflow.auth.domain.GroupMembership;
import com.eduflow.auth.domain.Role;
import com.eduflow.auth.domain.StudentGroup;
import com.eduflow.auth.domain.User;
import com.eduflow.auth.repository.EstablishmentRepository;
import com.eduflow.auth.repository.GroupInstructorRepository;
import com.eduflow.auth.repository.GroupMembershipRepository;
import com.eduflow.auth.repository.StudentGroupRepository;
import com.eduflow.auth.repository.UserRepository;
import com.eduflow.curriculum.domain.Course;
import com.eduflow.curriculum.domain.CourseModule;
import com.eduflow.curriculum.domain.Curriculum;
import com.eduflow.curriculum.domain.Enrollment;
import com.eduflow.curriculum.domain.EnrollmentSource;
import com.eduflow.curriculum.domain.EnrollmentStatus;
import com.eduflow.curriculum.domain.GamificationConfig;
import com.eduflow.curriculum.domain.Lesson;
import com.eduflow.curriculum.domain.LessonProgress;
import com.eduflow.curriculum.domain.LessonType;
import com.eduflow.curriculum.domain.ProgressStatus;
import com.eduflow.curriculum.domain.PublicationStatus;
import com.eduflow.curriculum.domain.Semester;
import com.eduflow.curriculum.prerequisite.PrerequisiteRule;
import com.eduflow.curriculum.prerequisite.PrerequisiteRule.ActivityCompletedRule;
import com.eduflow.curriculum.prerequisite.PrerequisiteRule.AndRule;
import com.eduflow.curriculum.prerequisite.PrerequisiteRule.MinScoreRule;
import com.eduflow.curriculum.prerequisite.PrerequisiteRule.OrRule;
import com.eduflow.curriculum.prerequisite.PrerequisiteRule.UnlockDateRule;
import com.eduflow.curriculum.repository.CourseModuleRepository;
import com.eduflow.curriculum.repository.CourseRepository;
import com.eduflow.curriculum.repository.CurriculumRepository;
import com.eduflow.curriculum.repository.EnrollmentRepository;
import com.eduflow.curriculum.repository.LessonProgressRepository;
import com.eduflow.curriculum.repository.LessonRepository;
import com.eduflow.curriculum.repository.SemesterRepository;
import com.eduflow.curriculum.service.CurriculumJsonCodec;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Idempotent development data seeder showcasing:
 * - 5 roles (LEARNER, INSTRUCTOR, PEDAGOGICAL_MANAGER, PROCTOR, ADMIN)
 * - Strict multi-tenant isolation (2 establishments) & instructor group isolation (2 groups)
 * - Versioned curricula (v1 PUBLISHED + v2 DRAFT)
 * - Independent instructor-selected course languages (English & French courses side by side)
 * - Per-course gamification toggle (Game Mode vs Simple Academic Mode)
 * - Compound prerequisites: A AND (B OR C), MIN_SCORE, and UNLOCK_DATE
 */
@Component
@Order(1)
@ConditionalOnProperty(name = "eduflow.seed.enabled", havingValue = "true")
public class DevDataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DevDataSeeder.class);
    private static final String DEV_PASSWORD = "EduFlow2026!";

    private final EstablishmentRepository establishmentRepository;
    private final UserRepository userRepository;
    private final StudentGroupRepository groupRepository;
    private final GroupMembershipRepository groupMembershipRepository;
    private final GroupInstructorRepository groupInstructorRepository;
    private final CurriculumRepository curriculumRepository;
    private final SemesterRepository semesterRepository;
    private final CourseRepository courseRepository;
    private final CourseModuleRepository moduleRepository;
    private final LessonRepository lessonRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final LessonProgressRepository progressRepository;
    private final PasswordEncoder passwordEncoder;
    private final CurriculumJsonCodec jsonCodec;

    public DevDataSeeder(
            EstablishmentRepository establishmentRepository,
            UserRepository userRepository,
            StudentGroupRepository groupRepository,
            GroupMembershipRepository groupMembershipRepository,
            GroupInstructorRepository groupInstructorRepository,
            CurriculumRepository curriculumRepository,
            SemesterRepository semesterRepository,
            CourseRepository courseRepository,
            CourseModuleRepository moduleRepository,
            LessonRepository lessonRepository,
            EnrollmentRepository enrollmentRepository,
            LessonProgressRepository progressRepository,
            PasswordEncoder passwordEncoder,
            CurriculumJsonCodec jsonCodec
    ) {
        this.establishmentRepository = establishmentRepository;
        this.userRepository = userRepository;
        this.groupRepository = groupRepository;
        this.groupMembershipRepository = groupMembershipRepository;
        this.groupInstructorRepository = groupInstructorRepository;
        this.curriculumRepository = curriculumRepository;
        this.semesterRepository = semesterRepository;
        this.courseRepository = courseRepository;
        this.moduleRepository = moduleRepository;
        this.lessonRepository = lessonRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.progressRepository = progressRepository;
        this.passwordEncoder = passwordEncoder;
        this.jsonCodec = jsonCodec;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        Establishment mainEst = establishmentRepository.findByCode("EDUFLOW-MAIN")
                .orElseThrow(() -> new IllegalStateException("Default establishment EDUFLOW-MAIN missing"));

        if (userRepository.existsByEstablishmentIdAndEmailIgnoreCase(mainEst.getId(), "learner@eduflow.dev")) {
            log.info("Phase 1 dev seed data already present — skipping.");
            return;
        }

        log.info("Seeding EduFlow Phase 1 development data...");
        String encodedPassword = passwordEncoder.encode(DEV_PASSWORD);

        // Secondary establishment for multi-tenant isolation verification
        Establishment secondaryEst = establishmentRepository.findByCode("TECH-INST").orElseGet(() -> {
            Establishment est = new Establishment();
            est.setCode("TECH-INST");
            est.setName("Atlantic Tech Institute");
            est.setDefaultLocale("en");
            est.setActive(true);
            return establishmentRepository.save(est);
        });

        // 5 Roles in EDUFLOW-MAIN
        User learner1 = createUser(mainEst.getId(), "learner@eduflow.dev", "Amine Benali", Role.LEARNER, "en", encodedPassword);
        User learner2 = createUser(mainEst.getId(), "learner2@eduflow.dev", "Claire Moreau", Role.LEARNER, "fr", encodedPassword);
        User instructor = createUser(mainEst.getId(), "instructor@eduflow.dev", "Dr. Sarah Jenkins", Role.INSTRUCTOR, "en", encodedPassword);
        User manager = createUser(mainEst.getId(), "manager@eduflow.dev", "Prof. Karim Mansouri", Role.PEDAGOGICAL_MANAGER, "fr", encodedPassword);
        createUser(mainEst.getId(), "proctor@eduflow.dev", "Nadia Laurent", Role.PROCTOR, "en", encodedPassword);
        createUser(mainEst.getId(), "admin@eduflow.dev", "Alex Rivera", Role.ADMIN, "en", encodedPassword);

        // User in secondary tenant
        createUser(secondaryEst.getId(), "other@techinst.dev", "Lucas Meyer", Role.LEARNER, "en", encodedPassword);

        // Student groups (Instructor assigned ONLY to CS-2026-A, NOT CS-2026-B)
        StudentGroup groupA = createGroup(mainEst.getId(), "CS-2026-A", "Computer Science Cohort A", "2026-2027");
        StudentGroup groupB = createGroup(mainEst.getId(), "CS-2026-B", "Computer Science Cohort B", "2026-2027");
        addMember(groupA.getId(), learner1.getId());
        addMember(groupB.getId(), learner2.getId());
        assignInstructor(groupA.getId(), instructor.getId());

        // Curriculum v1 (PUBLISHED) + v2 (DRAFT)
        Curriculum csDiplomaV1 = createCurriculum(
                mainEst.getId(),
                "DIPLOMA-CS",
                1,
                "B.Sc. Software & Distributed Systems Engineering",
                "Official 2-semester diploma curriculum combining English and French-authored modules with compound prerequisites.",
                PublicationStatus.PUBLISHED,
                manager.getId()
        );
        createCurriculum(
                mainEst.getId(),
                "DIPLOMA-CS",
                2,
                "B.Sc. Software & Distributed Systems Engineering (2027 Draft)",
                "Draft next-year curriculum revision visible only to curriculum authors and managers.",
                PublicationStatus.DRAFT,
                manager.getId()
        );

        Semester sem1 = createSemester(mainEst.getId(), csDiplomaV1.getId(), "S1-FOUNDATIONS", "Semester 1 — Core Foundations", 1);
        Semester sem2 = createSemester(mainEst.getId(), csDiplomaV1.getId(), "S2-SYSTEMS", "Semester 2 — Systems & Architecture", 2);

        // --- Semester 1 Courses ---
        Course cs101 = createCourse(
                mainEst.getId(), sem1.getId(), "CS101", 1, "CS-101",
                "Foundations of Algorithms & Data Structures",
                "Complexity analysis, trees, graphs, and dynamic programming written in English.",
                "en", PublicationStatus.PUBLISHED, 30, "ALGO2026",
                GamificationConfig.fullGame(), null, instructor.getId()
        );
        CourseModule cs101Mod1 = createModule(mainEst.getId(), cs101.getId(), "CS101-M1", "Asymptotic Analysis & Linear Structures", "Big-O notation, stacks, queues, and linked lists.", 1, null);
        Lesson cs101L1 = createLesson(mainEst.getId(), cs101Mod1.getId(), "CS101-L1", "Big-O Complexity & Recurrence Relations",
                "## Asymptotic Growth\nAnalyze time and space complexity using Master Theorem and recurrence trees.",
                LessonType.VIDEO, 20, 960,
                List.of("Big-O bounds worst-case growth rate independently of hardware constants.", "Master Theorem solves divide-and-conquer recurrences T(n) = aT(n/b) + f(n).", "Prefer O(n log n) sorting and O(1) hash lookups under exam peaks."),
                1, null);
        Lesson cs101L2 = createLesson(mainEst.getId(), cs101Mod1.getId(), "CS101-L2", "Balanced Trees & Graph Traversal (BFS / DFS)",
                "## Trees & Graphs\nMaster shortest paths, topological sort, and cycle detection for dependency DAGs.",
                LessonType.ARTICLE, 25, 0,
                List.of("BFS finds unweighted shortest paths level by level using a FIFO queue.", "DFS detects cycles in directed graphs via recursion stack states.", "Topological sorting powers prerequisite dependency resolution."),
                2, new ActivityCompletedRule("CS101-L1", "Big-O Complexity"));

        Course cs102 = createCourse(
                mainEst.getId(), sem1.getId(), "CS102", 1, "CS-102",
                "Bases de Données Relationnelles & SQL",
                "Modélisation entité-association, normalisation 3FN, transactions ACID et optimisation d'index en PostgreSQL.",
                "fr", PublicationStatus.PUBLISHED, 25, "SQL2026",
                GamificationConfig.fullGame(), null, instructor.getId()
        );
        CourseModule cs102Mod1 = createModule(mainEst.getId(), cs102.getId(), "CS102-M1", "Modélisation, Indexation & Transactions ACID", "Conception robuste de schémas PostgreSQL.", 1, null);
        Lesson cs102L1 = createLesson(mainEst.getId(), cs102Mod1.getId(), "CS102-L1", "Normalisation (1FN à 3FN) et Clés Étrangères",
                "## Normalisation Relationnelle\nÉliminez les anomalies d'insertion, de mise à jour et de suppression grâce à la 3e forme normale.",
                LessonType.VIDEO, 20, 1140,
                List.of("La 1FN impose des attributs atomiques sans groupes répétitifs.", "La 3FN élimine les dépendances transitives vers des colonnes non-clés.", "Les contraintes d'intégrité référentielle protègent la cohérence académique."),
                1, null);
        Lesson cs102L2 = createLesson(mainEst.getId(), cs102Mod1.getId(), "CS102-L2", "Transactions ACID, Isolation & Index B-Tree",
                "## Transactions & Performances\nComprenez MVCC dans PostgreSQL, les niveaux d'isolation et la lecture d'un EXPLAIN ANALYZE.",
                LessonType.QUIZ, 30, 0,
                List.of("ACID garantit Atomicité, Cohérence, Isolation et Durabilité.", "MVCC permet aux lectures de ne jamais bloquer les écritures concurrentes.", "Un index composite suit la règle du préfixe le plus à gauche."),
                2, new ActivityCompletedRule("CS102-L1", "Normalisation 3FN"));

        Course cs103 = createCourse(
                mainEst.getId(), sem1.getId(), "CS103", 1, "CS-103",
                "Linux Systems & Networking Essentials",
                "Processes, sockets, TLS, DNS, and container primitives — intentionally configured in Simple Academic Mode (gamification OFF).",
                "en", PublicationStatus.PUBLISHED, 40, "LINUX2026",
                GamificationConfig.simpleAcademic(), null, instructor.getId()
        );
        CourseModule cs103Mod1 = createModule(mainEst.getId(), cs103.getId(), "CS103-M1", "OS Internals & TCP/IP", "Core systems fundamentals.", 1, null);
        createLesson(mainEst.getId(), cs103Mod1.getId(), "CS103-L1", "Processes, Namespaces & Cgroups",
                "## Container Primitives\nLearn how Linux namespaces and cgroups isolate workloads cleanly.",
                LessonType.ARTICLE, 20, 0,
                List.of("Namespaces isolate PID, network, mount, and user views.", "Cgroups enforce CPU and memory limits per container.", "Non-root container users reduce blast radius in production."),
                1, null);
        createLesson(mainEst.getId(), cs103Mod1.getId(), "CS103-L2", "HTTP/2, TLS Handshakes & Reverse Proxies",
                "## Secure Networking\nUnderstand TLS termination, ACME certificates, and WebSocket upgrades.",
                LessonType.VIDEO, 25, 1320,
                List.of("TLS encrypts traffic in transit and authenticates server identity.", "Reverse proxies terminate HTTPS and route stateless replicas.", "WebSockets upgrade an HTTP/1.1 connection for full-duplex sync."),
                2, null);

        // --- Semester 2 Courses (Compound Prerequisites!) ---
        PrerequisiteRule cs201Rule = new AndRule(List.of(
                new ActivityCompletedRule("CS101", "CS-101 Algorithms"),
                new OrRule(List.of(
                        new ActivityCompletedRule("CS102", "CS-102 Bases de Données"),
                        new ActivityCompletedRule("CS103", "CS-103 Linux & Networking")
                ))
        ));
        Course cs201 = createCourse(
                mainEst.getId(), sem2.getId(), "CS201", 1, "CS-201",
                "Systèmes Distribués & Concurrence",
                "Consensus, réplication, files Redis, tolérance aux pannes réseau et mise à l'échelle horizontale.",
                "fr", PublicationStatus.PUBLISHED, 20, "DIST2026",
                GamificationConfig.fullGame(), cs201Rule, instructor.getId()
        );
        CourseModule cs201Mod1 = createModule(mainEst.getId(), cs201.getId(), "CS201-M1", "Tolérance aux Pannes & Tampons Redis", "Architecture stateless à haute charge.", 1, null);
        createLesson(mainEst.getId(), cs201Mod1.getId(), "CS201-L1", "Horloges Logiques, Verrous Distribués & Idempotence",
                "## Résilience Réseau\nConcevez des écritures idempotentes capables de survivre à une coupure réseau de 90 secondes.",
                LessonType.VIDEO, 30, 1500,
                List.of("Ne jamais faire confiance à l'horloge du navigateur pour une minuterie d'examen.", "Un tampon Redis AOF absorbe les pics de 8 000 candidats sous 200 ms p95.", "L'idempotence évite tout doublon lors d'une resynchronisation hors ligne."),
                1, null);

        PrerequisiteRule cs202Rule = new AndRule(List.of(
                new ActivityCompletedRule("CS101", "CS-101 Algorithms"),
                new MinScoreRule("CS102", 70.0, "CS-102 SQL Score >= 70%")
        ));
        Course cs202 = createCourse(
                mainEst.getId(), sem2.getId(), "CS202", 1, "CS-202",
                "Enterprise Java & Cloud Architecture",
                "Spring Boot 4, JPA performance tuning, OpenAPI governance, and containerized production deployments.",
                "en", PublicationStatus.PUBLISHED, 25, "JAVA2026",
                GamificationConfig.fullGame(), cs202Rule, instructor.getId()
        );
        CourseModule cs202Mod1 = createModule(mainEst.getId(), cs202.getId(), "CS202-M1", "Modular Monoliths & Observability", "Spring Boot 4 production patterns.", 1, null);
        createLesson(mainEst.getId(), cs202Mod1.getId(), "CS202-L1", "Stateless APIs, RFC 7807 & Prometheus Metrics",
                "## Production Readiness\nBuild horizontally scalable Spring Boot services with clean domain boundaries.",
                LessonType.ARTICLE, 25, 0,
                List.of("Stateless JWT services scale cleanly behind Traefik.", "RFC 7807 ProblemDetail standardizes API error responses.", "Micrometer + Prometheus expose latency percentiles in real time."),
                1, null);

        PrerequisiteRule cs203Rule = new AndRule(List.of(
                new ActivityCompletedRule("CS201", "CS-201 Systèmes Distribués"),
                new UnlockDateRule(Instant.parse("2026-01-01T00:00:00Z"), "Semester 2 Open Date")
        ));
        Course cs203 = createCourse(
                mainEst.getId(), sem2.getId(), "CS203", 1, "CS-203",
                "Cybersecurity & Cryptography Capstone",
                "Applied HMAC-SHA256 signatures, AES-GCM encryption at rest, anti-enumeration tokens, and audit forensics.",
                "en", PublicationStatus.PUBLISHED, 15, "SEC2026",
                GamificationConfig.fullGame(), cs203Rule, instructor.getId()
        );
        CourseModule cs203Mod1 = createModule(mainEst.getId(), cs203.getId(), "CS203-M1", "Applied Signatures & Tamper Detection", "Verifiable credentials and audit logs.", 1, null);
        createLesson(mainEst.getId(), cs203Mod1.getId(), "CS203-L1", "HMAC-SHA256 Signatures & Anti-Enumeration",
                "## Cryptographic Integrity\nSign issued certificates so any database modification immediately flags INVALID.",
                LessonType.ARTICLE, 30, 0,
                List.of("Use non-sequential cryptographic tokens to block enumeration attacks.", "Verify signatures in constant time against canonical certificate fields.", "Keep revoked certificates verifiable with an explicit REVOKED status."),
                1, null);

        // Seed Learner 1 enrollments & realistic progress:
        // - CS101: COMPLETED (both lessons completed, avg score 88%)
        // - CS102: ACTIVE (lesson 1 completed with video resume & score 85%, lesson 2 pending -> completing it unlocks CS201 & CS202!)
        // - CS103: ACTIVE (0/2 lessons completed)
        createEnrollment(mainEst.getId(), learner1.getId(), cs101.getId(), groupA.getId(), EnrollmentSource.GROUP_CSV, EnrollmentStatus.COMPLETED);
        createEnrollment(mainEst.getId(), learner1.getId(), cs102.getId(), groupA.getId(), EnrollmentSource.GROUP_CSV, EnrollmentStatus.ACTIVE);
        createEnrollment(mainEst.getId(), learner1.getId(), cs103.getId(), groupA.getId(), EnrollmentSource.INDIVIDUAL, EnrollmentStatus.ACTIVE);

        createProgress(mainEst.getId(), learner1.getId(), cs101L1, cs101.getStableKey(), ProgressStatus.COMPLETED, 1260, 960, 86.0);
        createProgress(mainEst.getId(), learner1.getId(), cs101L2, cs101.getStableKey(), ProgressStatus.COMPLETED, 1540, 0, 90.0);
        createProgress(mainEst.getId(), learner1.getId(), cs102L1, cs102.getStableKey(), ProgressStatus.COMPLETED, 1180, 1140, 85.0);
        createProgress(mainEst.getId(), learner1.getId(), cs102L2, cs102.getStableKey(), ProgressStatus.IN_PROGRESS, 420, 0, null);

        log.info("EduFlow Phase 1 dev seed data created successfully.");
    }

    private User createUser(UUID estId, String email, String fullName, Role role, String lang, String passwordHash) {
        User u = new User();
        u.setEstablishmentId(estId);
        u.setEmail(email);
        u.setFullName(fullName);
        u.setRole(role);
        u.setPreferredLanguage(lang);
        u.setPasswordHash(passwordHash);
        u.setActive(true);
        return userRepository.save(u);
    }

    private StudentGroup createGroup(UUID estId, String code, String name, String academicYear) {
        StudentGroup g = new StudentGroup();
        g.setEstablishmentId(estId);
        g.setCode(code);
        g.setName(name);
        g.setAcademicYear(academicYear);
        return groupRepository.save(g);
    }

    private void addMember(UUID groupId, UUID learnerId) {
        GroupMembership m = new GroupMembership();
        m.setGroupId(groupId);
        m.setLearnerId(learnerId);
        groupMembershipRepository.save(m);
    }

    private void assignInstructor(UUID groupId, UUID instructorId) {
        GroupInstructor gi = new GroupInstructor();
        gi.setGroupId(groupId);
        gi.setInstructorId(instructorId);
        groupInstructorRepository.save(gi);
    }

    private Curriculum createCurriculum(UUID estId, String stableKey, int version, String title, String desc, PublicationStatus status, UUID createdBy) {
        Curriculum c = new Curriculum();
        c.setEstablishmentId(estId);
        c.setStableKey(stableKey);
        c.setVersionNumber(version);
        c.setTitle(title);
        c.setDescription(desc);
        c.setPublicationStatus(status);
        c.setPublishedAt(status == PublicationStatus.PUBLISHED ? Instant.now() : null);
        c.setCreatedBy(createdBy);
        return curriculumRepository.save(c);
    }

    private Semester createSemester(UUID estId, UUID curriculumId, String stableKey, String title, int orderIndex) {
        Semester s = new Semester();
        s.setEstablishmentId(estId);
        s.setCurriculumId(curriculumId);
        s.setStableKey(stableKey);
        s.setTitle(title);
        s.setOrderIndex(orderIndex);
        return semesterRepository.save(s);
    }

    private Course createCourse(
            UUID estId, UUID semesterId, String stableKey, int version, String code, String title,
            String desc, String lang, PublicationStatus status, Integer capacity, String accessCode,
            GamificationConfig gamificationConfig, PrerequisiteRule rule, UUID instructorId
    ) {
        Course c = new Course();
        c.setEstablishmentId(estId);
        c.setSemesterId(semesterId);
        c.setStableKey(stableKey);
        c.setVersionNumber(version);
        c.setCode(code);
        c.setTitle(title);
        c.setDescription(desc);
        c.setLanguage(lang);
        c.setPublicationStatus(status);
        c.setMaxCapacity(capacity);
        c.setAccessCode(accessCode);
        c.setGamificationConfigJson(jsonCodec.writeGamificationConfig(gamificationConfig));
        c.setPrerequisiteRuleJson(jsonCodec.writePrerequisiteRule(rule));
        c.setInstructorId(instructorId);
        c.setPublishedAt(status == PublicationStatus.PUBLISHED ? Instant.now() : null);
        return courseRepository.save(c);
    }

    private CourseModule createModule(UUID estId, UUID courseId, String stableKey, String title, String desc, int orderIndex, PrerequisiteRule rule) {
        CourseModule m = new CourseModule();
        m.setEstablishmentId(estId);
        m.setCourseId(courseId);
        m.setStableKey(stableKey);
        m.setTitle(title);
        m.setDescription(desc);
        m.setOrderIndex(orderIndex);
        m.setPrerequisiteRuleJson(jsonCodec.writePrerequisiteRule(rule));
        return moduleRepository.save(m);
    }

    private Lesson createLesson(
            UUID estId, UUID moduleId, String stableKey, String title, String markdown,
            LessonType type, int estMinutes, int videoSeconds, List<String> takeaways,
            int orderIndex, PrerequisiteRule rule
    ) {
        Lesson l = new Lesson();
        l.setEstablishmentId(estId);
        l.setModuleId(moduleId);
        l.setStableKey(stableKey);
        l.setTitle(title);
        l.setContentMarkdown(markdown);
        l.setLessonType(type);
        l.setEstimatedMinutes(estMinutes);
        l.setVideoDurationSeconds(videoSeconds);
        l.setKeyTakeawaysJson(jsonCodec.writeTakeaways(takeaways));
        l.setOrderIndex(orderIndex);
        l.setPrerequisiteRuleJson(jsonCodec.writePrerequisiteRule(rule));
        return lessonRepository.save(l);
    }

    private void createEnrollment(UUID estId, UUID learnerId, UUID courseId, UUID groupId, EnrollmentSource source, EnrollmentStatus status) {
        Enrollment e = new Enrollment();
        e.setEstablishmentId(estId);
        e.setLearnerId(learnerId);
        e.setCourseId(courseId);
        e.setGroupId(groupId);
        e.setSource(source);
        e.setStatus(status);
        enrollmentRepository.save(e);
    }

    private void createProgress(
            UUID estId, UUID learnerId, Lesson lesson, String courseStableKey,
            ProgressStatus status, int activeSeconds, int resumePos, Double score
    ) {
        LessonProgress lp = new LessonProgress();
        lp.setEstablishmentId(estId);
        lp.setLearnerId(learnerId);
        lp.setLessonId(lesson.getId());
        lp.setLessonStableKey(lesson.getStableKey());
        lp.setCourseStableKey(courseStableKey);
        lp.setStatus(status);
        lp.setCumulativeActiveSeconds(activeSeconds);
        lp.setVideoResumePositionSeconds(resumePos);
        lp.setScorePercentage(score);
        lp.setCompletedAt(status == ProgressStatus.COMPLETED ? Instant.now() : null);
        progressRepository.save(lp);
    }
}
