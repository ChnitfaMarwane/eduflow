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
import com.eduflow.curriculum.prerequisite.PrerequisiteRule.OrRule;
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
import java.util.Set;
import java.util.UUID;

/**
 * Idempotent & reconciling development data seeder for a 12-course testing Skill Tree DAG.
 * STRICTLY FOR DEV/TESTING (`eduflow.seed.enabled=true` in application-dev.yml; disabled in prod).
 *
 * Semester 1 — Programming & SQL Foundations:
 *   1. Algorithm Fundamentals (ALGO101)
 *   2. C - Programming Fundamentals (C101)
 *   3. Java - Programming Fundamentals (JAVA101)
 *   4. Python - Programming Fundamentals (PY101)
 *   5. SQL (SQL101)
 * Semester 2 — Core Systems & Databases:
 *   6. PL/SQL (PLSQL101) — (ALGO101 OR C101 OR JAVA101 OR PY101) AND SQL101
 *   7. Data Structures & Graph Algorithms (DS201) — ALGO101 AND (C101 OR JAVA101 OR PY101)
 *   8. Spring Boot 3 & REST APIs (SPRING201) — JAVA101 AND SQL101
 *   9. Operating Systems & Networking (SYS201) — C101
 * Semester 3 — Specializations:
 *   10. Applied Machine Learning (ML301) — PY101 AND DS201
 *   11. Distributed Systems & Microservices (DIST301) — SPRING201 AND SYS201
 * Semester 4 — Capstone:
 *   12. Cloud Architecture Capstone (CAP401) — (DIST301 OR ML301) AND PLSQL101
 *
 * Two Learner Test Accounts:
 * - Advanced Test Learner (learner@eduflow.dev): passed all 5 Sem 1 prerequisites; Sem 2 UNLOCKED, Sem 3–4 LOCKED.
 * - Fresh Test Learner (fresh@eduflow.dev): completed NONE (all Sem 2–4 strictly locked).
 */
@Component
@Order(1)
@ConditionalOnProperty(name = "eduflow.seed.enabled", havingValue = "true")
public class DevDataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DevDataSeeder.class);
    public static final String DEV_PASSWORD = "EduFlow2026!";

    public static final Set<String> CANONICAL_COURSE_KEYS = Set.of(
            "ALGO101", "C101", "JAVA101", "PY101", "SQL101",
            "PLSQL101", "DS201", "SPRING201", "SYS201",
            "ML301", "DIST301", "CAP401"
    );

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

        // Core accounts in EDUFLOW-MAIN (idempotent)
        User advancedLearner = ensureUser(mainEst.getId(), "learner@eduflow.dev", "Amine Benali", Role.LEARNER, "en", encodedPassword);
        User freshLearner = ensureUser(mainEst.getId(), "fresh@eduflow.dev", "Claire Moreau", Role.LEARNER, "fr", encodedPassword);
        User instructor = ensureUser(mainEst.getId(), "instructor@eduflow.dev", "Dr. Sarah Jenkins", Role.INSTRUCTOR, "en", encodedPassword);
        User manager = ensureUser(mainEst.getId(), "manager@eduflow.dev", "Prof. Karim Mansouri", Role.PEDAGOGICAL_MANAGER, "fr", encodedPassword);
        ensureUser(mainEst.getId(), "proctor@eduflow.dev", "Nadia Laurent", Role.PROCTOR, "en", encodedPassword);
        ensureUser(mainEst.getId(), "admin@eduflow.dev", "Alex Rivera", Role.ADMIN, "en", encodedPassword);

        // User in secondary tenant
        ensureUser(secondaryEst.getId(), "other@techinst.dev", "Lucas Meyer", Role.LEARNER, "en", encodedPassword);

        // Student groups (Instructor assigned ONLY to CS-2026-A, NOT CS-2026-B)
        StudentGroup groupA = ensureGroup(mainEst.getId(), "CS-2026-A", "Computer Science Cohort A", "2026-2027");
        StudentGroup groupB = ensureGroup(mainEst.getId(), "CS-2026-B", "Computer Science Cohort B", "2026-2027");
        ensureMember(groupA.getId(), advancedLearner.getId());
        ensureMember(groupB.getId(), freshLearner.getId());
        ensureInstructor(groupA.getId(), instructor.getId());

        // Reconcile leftover old demo courses (e.g., CS101, CS102, CS103, CS201, CS202, CS203)
        List<Course> existingCourses = courseRepository.findAllByEstablishmentIdOrderByCodeAscVersionNumberDesc(mainEst.getId());
        List<Course> obsoleteCourses = existingCourses.stream()
                .filter(c -> !CANONICAL_COURSE_KEYS.contains(c.getStableKey()))
                .toList();
        if (!obsoleteCourses.isEmpty()) {
            log.info("Cleaning {} obsolete demo courses from EDUFLOW-MAIN catalog...", obsoleteCourses.size());
            courseRepository.deleteAll(obsoleteCourses);
            courseRepository.flush();
        }

        // Curriculum v1 (PUBLISHED)
        Curriculum csDiplomaV1 = curriculumRepository
                .findAllByEstablishmentIdOrderByStableKeyAscVersionNumberDesc(mainEst.getId())
                .stream()
                .filter(c -> "DIPLOMA-CS".equals(c.getStableKey()) && c.getVersionNumber() == 1)
                .findFirst()
                .orElseGet(() -> createCurriculum(
                        mainEst.getId(),
                        "DIPLOMA-CS",
                        1,
                        "B.Sc. Computer Science & Database Engineering",
                        "Clean 6-course testing curriculum showcasing compound prerequisites and Boss Adventure progression.",
                        PublicationStatus.PUBLISHED,
                        manager.getId()
                ));

        Semester sem1 = ensureSemester(mainEst.getId(), csDiplomaV1.getId(), "S1-FOUNDATIONS", "Semester 1 — Programming & SQL Foundations", 1);
        Semester sem2 = ensureSemester(mainEst.getId(), csDiplomaV1.getId(), "S2-ADVANCED-DB", "Semester 2 — Core Systems & Databases", 2);
        Semester sem3 = ensureSemester(mainEst.getId(), csDiplomaV1.getId(), "S3-SPECIALIZATIONS", "Semester 3 — Specializations", 3);
        Semester sem4 = ensureSemester(mainEst.getId(), csDiplomaV1.getId(), "S4-CAPSTONE", "Semester 4 — Capstone", 4);

        // 1. Algorithm Fundamentals
        Course algo = ensureCourse(
                mainEst.getId(), sem1.getId(), "ALGO101", 1, "ALGO-101",
                "Algorithm Fundamentals",
                "Asymptotic complexity, recursion, trees, graphs, sorting, and dynamic programming.",
                "en", PublicationStatus.PUBLISHED, 60, "ALGO2026",
                GamificationConfig.fullGame(), null, instructor.getId()
        );
        CourseModule algoMod = ensureModule(mainEst.getId(), algo.getId(), "ALGO101-M1", "Complexity & Core Data Structures", "Big-O analysis, linear structures, and graph traversal.", 1, null);
        Lesson algoL1 = ensureLesson(mainEst.getId(), algoMod.getId(), "ALGO101-L1", "Big-O Complexity & Recurrences",
                "## Asymptotic Analysis\nAnalyze worst-case time and space complexity using Big-O notation and recurrence relations.",
                LessonType.VIDEO, 20, 960,
                List.of("Big-O bounds worst-case growth rate independently of hardware constants.", "Master Theorem solves divide-and-conquer recurrences.", "Prefer O(n log n) sorting and O(1) hash lookups under load."),
                1, null);
        Lesson algoL2 = ensureLesson(mainEst.getId(), algoMod.getId(), "ALGO101-L2", "Trees, Graphs & Topological Sort",
                "## Graph Traversal\nMaster BFS, DFS, cycle detection, and topological sorting for dependency DAGs.",
                LessonType.ARTICLE, 25, 0,
                List.of("BFS finds unweighted shortest paths using a FIFO queue.", "DFS detects cycles in directed graphs.", "Topological sorting resolves prerequisite dependency DAGs."),
                2, null);

        // 2. C - Programming Fundamentals
        Course cCourse = ensureCourse(
                mainEst.getId(), sem1.getId(), "C101", 1, "C-101",
                "C - Programming Fundamentals",
                "Structured C programming: pointers, memory layout, structs, arrays, and modular compilation.",
                "en", PublicationStatus.PUBLISHED, 60, "CLANG2026",
                GamificationConfig.fullGame(), null, instructor.getId()
        );
        CourseModule cMod = ensureModule(mainEst.getId(), cCourse.getId(), "C101-M1", "Pointers, Memory & Control Flow", "Master low-level C fundamentals safely.", 1, null);
        Lesson cL1 = ensureLesson(mainEst.getId(), cMod.getId(), "C101-L1", "Variables, Control Flow & Functions in C",
                "## Structured C\nUnderstand stack frames, pass-by-value semantics, and header/source separation.",
                LessonType.ARTICLE, 20, 0,
                List.of("C passes function arguments by value unless pointers are passed explicitly.", "Header files (.h) declare interfaces while .c files define implementations.", "Always initialize local variables before reading them."),
                1, null);
        Lesson cL2 = ensureLesson(mainEst.getId(), cMod.getId(), "C101-L2", "Pointers, Arrays & Dynamic Allocation",
                "## Memory Management\nUse `malloc`, `calloc`, and `free` without leaks or dangling pointers.",
                LessonType.PRACTICE, 25, 0,
                List.of("Every malloc/calloc call must be paired with a corresponding free.", "Array indexing a[i] is equivalent to *(a + i).", "Check for NULL after dynamic allocation before dereferencing."),
                2, null);

        // 3. Java - Programming Fundamentals
        Course javaCourse = ensureCourse(
                mainEst.getId(), sem1.getId(), "JAVA101", 1, "JAVA-101",
                "Java - Programming Fundamentals",
                "Object-oriented Java 21: classes, interfaces, collections, generics, streams, and exception handling.",
                "en", PublicationStatus.PUBLISHED, 60, "JAVA2026",
                GamificationConfig.fullGame(), null, instructor.getId()
        );
        CourseModule javaMod = ensureModule(mainEst.getId(), javaCourse.getId(), "JAVA101-M1", "Object-Oriented Design & Collections", "Core Java 21 OOP principles and Collections API.", 1, null);
        Lesson javaL1 = ensureLesson(mainEst.getId(), javaMod.getId(), "JAVA101-L1", "Classes, Records & Interfaces in Java 21",
                "## Modern Java OOP\nModel immutable domain data with `record` types and polymorphic contracts with `interface`.",
                LessonType.VIDEO, 20, 1020,
                List.of("Java records generate concise immutable data carriers automatically.", "Program to interfaces (List, Map, Set) rather than concrete classes.", "Sealed classes restrict which subtypes may implement a hierarchy."),
                1, null);
        Lesson javaL2 = ensureLesson(mainEst.getId(), javaMod.getId(), "JAVA101-L2", "Collections, Generics & Stream Pipelines",
                "## Data Processing\nUse `HashMap`, `ArrayList`, and functional Stream pipelines cleanly.",
                LessonType.PRACTICE, 25, 0,
                List.of("Generics enforce compile-time type safety on collections.", "HashMap lookup averages O(1) when hashCode and equals are consistent.", "Streams process data declaratively without mutating source collections."),
                2, null);

        // 4. Python - Programming Fundamentals
        Course pythonCourse = ensureCourse(
                mainEst.getId(), sem1.getId(), "PY101", 1, "PY-101",
                "Python - Programming Fundamentals",
                "Idiomatic Python 3: dynamic typing, lists/dicts, comprehensions, functions, modules, and scripting.",
                "en", PublicationStatus.PUBLISHED, 60, "PY2026",
                GamificationConfig.fullGame(), null, instructor.getId()
        );
        CourseModule pyMod = ensureModule(mainEst.getId(), pythonCourse.getId(), "PY101-M1", "Pythonic Data Structures & Functions", "Clean, readable Python programming.", 1, null);
        Lesson pyL1 = ensureLesson(mainEst.getId(), pyMod.getId(), "PY101-L1", "Lists, Tuples, Sets & Dictionaries",
                "## Core Python Containers\nPick the right built-in container and write expressive list/dict comprehensions.",
                LessonType.ARTICLE, 20, 0,
                List.of("Dictionaries and sets provide average O(1) membership tests.", "Tuples are immutable sequences ideal for fixed structured records.", "Comprehensions express map/filter transformations concisely."),
                1, null);
        Lesson pyL2 = ensureLesson(mainEst.getId(), pyMod.getId(), "PY101-L2", "Functions, Modules & Virtual Environments",
                "## Modular Python\nStructure reusable packages, handle exceptions cleanly, and isolate dependencies.",
                LessonType.PRACTICE, 20, 0,
                List.of("Avoid mutable default arguments like def f(items=[]).", "Use context managers (with open(...)) to guarantee resource cleanup.", "Virtual environments isolate project dependencies cleanly."),
                2, null);

        // 5. SQL
        Course sqlCourse = ensureCourse(
                mainEst.getId(), sem1.getId(), "SQL101", 1, "SQL-101",
                "SQL",
                "Relational modeling, 3NF normalization, JOINs, aggregations, window functions, indexes, and ACID transactions.",
                "en", PublicationStatus.PUBLISHED, 60, "SQL2026",
                GamificationConfig.fullGame(), null, instructor.getId()
        );
        CourseModule sqlMod = ensureModule(mainEst.getId(), sqlCourse.getId(), "SQL101-M1", "Queries, Joins & ACID Transactions", "Master relational SQL foundations.", 1, null);
        Lesson sqlL1 = ensureLesson(mainEst.getId(), sqlMod.getId(), "SQL101-L1", "Normalization (1NF-3NF), Keys & JOINs",
                "## Relational Design\nEliminate update anomalies with 3NF and combine normalized tables with INNER/LEFT JOINs.",
                LessonType.VIDEO, 20, 1140,
                List.of("3NF removes transitive dependencies on non-key columns.", "Foreign keys enforce referential integrity across related tables.", "Use LEFT JOIN when unmatched rows from the primary table must be preserved."),
                1, null);
        Lesson sqlL2 = ensureLesson(mainEst.getId(), sqlMod.getId(), "SQL101-L2", "Aggregations, Indexes & ACID Transactions",
                "## Performance & Safety\nUnderstand B-Tree indexes, GROUP BY/HAVING, and ACID transaction guarantees.",
                LessonType.QUIZ, 25, 0,
                List.of("ACID guarantees Atomicity, Consistency, Isolation, and Durability.", "WHERE filters rows before grouping; HAVING filters aggregated groups.", "Composite B-Tree indexes follow the leftmost prefix rule."),
                2, null);

        // 6. PL/SQL — Exact Compound Prerequisite:
        // (Algorithm Fundamentals OR C - Programming Fundamentals OR Java - Programming Fundamentals OR Python - Programming Fundamentals) AND SQL
        PrerequisiteRule plsqlRule = new AndRule(List.of(
                new OrRule(List.of(
                        new ActivityCompletedRule("ALGO101", "Algorithm Fundamentals"),
                        new ActivityCompletedRule("C101", "C - Programming Fundamentals"),
                        new ActivityCompletedRule("JAVA101", "Java - Programming Fundamentals"),
                        new ActivityCompletedRule("PY101", "Python - Programming Fundamentals")
                )),
                new ActivityCompletedRule("SQL101", "SQL")
        ));
        Course plsql = ensureCourse(
                mainEst.getId(), sem2.getId(), "PLSQL101", 1, "PLSQL-101",
                "PL/SQL",
                "Maîtrisez Oracle PL/SQL à travers 5 chapitres : blocs anonymes, curseurs, packages, triggers et collections en masse.",
                "fr", PublicationStatus.PUBLISHED, 60, "PLSQL2026",
                GamificationConfig.fullGame(), plsqlRule, instructor.getId()
        );
        // Ensure PL/SQL always has French language, title, description, semester, and compound prerequisite rule even on existing DBs
        plsql.setTitle("PL/SQL");
        plsql.setLanguage("fr");
        plsql.setDescription("Maîtrisez Oracle PL/SQL à travers 5 chapitres : blocs anonymes, curseurs, packages, triggers et collections en masse.");
        plsql.setSemesterId(sem2.getId());
        plsql.setPrerequisiteRuleJson(jsonCodec.writePrerequisiteRule(plsqlRule));
        courseRepository.save(plsql);

        // 7. Data Structures & Graph Algorithms (Sem 2): ALGO101 AND (C101 OR JAVA101 OR PY101)
        PrerequisiteRule dsRule = new AndRule(List.of(
                new ActivityCompletedRule("ALGO101", "Algorithm Fundamentals"),
                new OrRule(List.of(
                        new ActivityCompletedRule("C101", "C - Programming Fundamentals"),
                        new ActivityCompletedRule("JAVA101", "Java - Programming Fundamentals"),
                        new ActivityCompletedRule("PY101", "Python - Programming Fundamentals")
                ))
        ));
        Course dsCourse = ensureCourse(
                mainEst.getId(), sem2.getId(), "DS201", 1, "DS-201",
                "Data Structures & Graph Algorithms",
                "Balanced trees, heaps, shortest-path graph algorithms, union-find, and dynamic programming.",
                "en", PublicationStatus.PUBLISHED, 60, "DS2026",
                GamificationConfig.fullGame(), dsRule, instructor.getId()
        );
        CourseModule dsMod = ensureModule(mainEst.getId(), dsCourse.getId(), "DS201-M1", "Trees, Heaps & Graphs", "Master non-linear data structures and shortest paths.", 1, null);
        ensureLesson(mainEst.getId(), dsMod.getId(), "DS201-L1", "Balanced Trees & Priority Queues",
                "## Logarithmic Structures\nKeep lookups fast under heavy updates with AVL/Red-Black trees and binary heaps.",
                LessonType.VIDEO, 25, 1080,
                List.of("AVL trees maintain balance factor in [-1, 1].", "Binary heaps support O(log n) insert and extract-min.", "Heaps power Dijkstra's shortest-path algorithm."),
                1, null);
        ensureLesson(mainEst.getId(), dsMod.getId(), "DS201-L2", "Dijkstra, MST & Dynamic Programming",
                "## Graph Optimization\nSolve weighted shortest paths, minimum spanning trees, and overlapping subproblems.",
                LessonType.PRACTICE, 30, 0,
                List.of("Dijkstra requires non-negative edge weights.", "Kruskal uses Union-Find with path compression.", "Memoization turns exponential recursion into polynomial DP."),
                2, null);

        // 8. Spring Boot 3 & REST APIs (Sem 2): JAVA101 AND SQL101
        PrerequisiteRule springRule = new AndRule(List.of(
                new ActivityCompletedRule("JAVA101", "Java - Programming Fundamentals"),
                new ActivityCompletedRule("SQL101", "SQL")
        ));
        Course springCourse = ensureCourse(
                mainEst.getId(), sem2.getId(), "SPRING201", 1, "SPR-201",
                "Spring Boot 3 & REST APIs",
                "Build production REST services with Spring Boot 3, Spring Data JPA, validation, and JWT security.",
                "en", PublicationStatus.PUBLISHED, 60, "SPRING2026",
                GamificationConfig.fullGame(), springRule, instructor.getId()
        );
        CourseModule springMod = ensureModule(mainEst.getId(), springCourse.getId(), "SPRING201-M1", "REST Controllers, JPA & Security", "Design clean, layered backend APIs.", 1, null);
        ensureLesson(mainEst.getId(), springMod.getId(), "SPRING201-L1", "Layered Services & DTO Validation",
                "## Clean API Design\nSeparate controllers, transactional services, and immutable record DTOs.",
                LessonType.VIDEO, 25, 1120,
                List.of("Use Java records with Jakarta Validation for API contracts.", "Keep controllers thin and delegate business rules to services.", "Return consistent RFC 7807 ProblemDetail errors."),
                1, null);
        ensureLesson(mainEst.getId(), springMod.getId(), "SPRING201-L2", "Spring Data JPA & Stateless JWT",
                "## Persistence & Auth\nAvoid N+1 queries and protect routes using stateless JWT filter chains.",
                LessonType.PRACTICE, 30, 0,
                List.of("Prefer JOIN FETCH or projections to prevent N+1 queries.", "Keep API sessions stateless with short-lived access tokens.", "Enforce RBAC authorization checks at the service boundary."),
                2, null);

        // 9. Operating Systems & Networking (Sem 2): C101
        PrerequisiteRule sysRule = new ActivityCompletedRule("C101", "C - Programming Fundamentals");
        Course sysCourse = ensureCourse(
                mainEst.getId(), sem2.getId(), "SYS201", 1, "SYS-201",
                "Operating Systems & Networking",
                "Processes, threads, virtual memory, POSIX sockets, TCP/IP, and concurrency primitives.",
                "en", PublicationStatus.PUBLISHED, 60, "SYS2026",
                GamificationConfig.fullGame(), sysRule, instructor.getId()
        );
        CourseModule sysMod = ensureModule(mainEst.getId(), sysCourse.getId(), "SYS201-M1", "Concurrency & Network Protocols", "Understand how software runs on OS kernels and networks.", 1, null);
        ensureLesson(mainEst.getId(), sysMod.getId(), "SYS201-L1", "Processes, Threads & Synchronization",
                "## Kernel Concurrency\nPrevent race conditions and deadlocks with mutexes, semaphores, and condition variables.",
                LessonType.ARTICLE, 25, 0,
                List.of("Threads share heap memory while processes have isolated address spaces.", "Always acquire multiple locks in a consistent global order.", "Condition variables avoid wasteful busy-waiting loops."),
                1, null);
        ensureLesson(mainEst.getId(), sysMod.getId(), "SYS201-L2", "TCP/IP, HTTP & POSIX Sockets",
                "## Networked Systems\nTrace packet flow from socket APIs through TLS and HTTP/2.",
                LessonType.PRACTICE, 25, 0,
                List.of("TCP provides ordered, reliable byte streams via 3-way handshake.", "Use non-blocking I/O or thread pools to handle concurrent clients.", "Always design timeouts and retries for unreliable networks."),
                2, null);

        // 10. Applied Machine Learning (Sem 3): PY101 AND DS201
        PrerequisiteRule mlRule = new AndRule(List.of(
                new ActivityCompletedRule("PY101", "Python - Programming Fundamentals"),
                new ActivityCompletedRule("DS201", "Data Structures & Graph Algorithms")
        ));
        Course mlCourse = ensureCourse(
                mainEst.getId(), sem3.getId(), "ML301", 1, "ML-301",
                "Applied Machine Learning",
                "Supervised learning, feature pipelines, evaluation metrics, regularization, and neural networks.",
                "en", PublicationStatus.PUBLISHED, 60, "ML2026",
                GamificationConfig.fullGame(), mlRule, instructor.getId()
        );
        CourseModule mlMod = ensureModule(mainEst.getId(), mlCourse.getId(), "ML301-M1", "Models, Pipelines & Evaluation", "Train and evaluate trustworthy ML models.", 1, null);
        ensureLesson(mainEst.getId(), mlMod.getId(), "ML301-L1", "Regression, Classification & Metrics",
                "## Model Evaluation\nChoose the right metric (F1, ROC-AUC, RMSE) and prevent data leakage.",
                LessonType.VIDEO, 25, 1020,
                List.of("Always split train/validation/test before fitting scalers.", "Accuracy misleads on heavily imbalanced datasets.", "Cross-validation gives more reliable generalization estimates."),
                1, null);
        ensureLesson(mainEst.getId(), mlMod.getId(), "ML301-L2", "Regularization & Tree Ensembles",
                "## Bias-Variance Tradeoff\nBalance overfitting and underfitting with L1/L2 penalties and gradient boosting.",
                LessonType.PRACTICE, 30, 0,
                List.of("L1 regularization encourages sparse feature weights.", "Random Forests reduce variance via bagging.", "Gradient boosting corrects residual errors iteratively."),
                2, null);

        // 11. Distributed Systems & Microservices (Sem 3): SPRING201 AND SYS201
        PrerequisiteRule distRule = new AndRule(List.of(
                new ActivityCompletedRule("SPRING201", "Spring Boot 3 & REST APIs"),
                new ActivityCompletedRule("SYS201", "Operating Systems & Networking")
        ));
        Course distCourse = ensureCourse(
                mainEst.getId(), sem3.getId(), "DIST301", 1, "DIST-301",
                "Distributed Systems & Microservices",
                "Consensus, replication, idempotency, circuit breakers, event streaming, and observability.",
                "en", PublicationStatus.PUBLISHED, 60, "DIST2026",
                GamificationConfig.fullGame(), distRule, instructor.getId()
        );
        CourseModule distMod = ensureModule(mainEst.getId(), distCourse.getId(), "DIST301-M1", "Resilience & Consensus", "Build fault-tolerant distributed backends.", 1, null);
        ensureLesson(mainEst.getId(), distMod.getId(), "DIST301-L1", "Idempotency, Retries & Circuit Breakers",
                "## Failure Isolation\nStop cascading failures using timeouts, exponential backoff, and circuit breakers.",
                LessonType.ARTICLE, 25, 0,
                List.of("Network calls can succeed on the server while timing out on the client.", "Use idempotency keys to make retries safe.", "Circuit breakers fail fast when downstream health degrades."),
                1, null);
        ensureLesson(mainEst.getId(), distMod.getId(), "DIST301-L2", "Replication, CAP & Event-Driven Flows",
                "## Data Consistency\nReason clearly about consistency vs availability during network partitions.",
                LessonType.VIDEO, 30, 1200,
                List.of("During a partition, systems trade off consistency against availability.", "Outbox patterns keep database writes and events atomic.", "Distributed tracing correlates latency across microservices."),
                2, null);

        // 12. Cloud Architecture Capstone (Sem 4): (DIST301 OR ML301) AND PLSQL101
        PrerequisiteRule capRule = new AndRule(List.of(
                new OrRule(List.of(
                        new ActivityCompletedRule("DIST301", "Distributed Systems & Microservices"),
                        new ActivityCompletedRule("ML301", "Applied Machine Learning")
                )),
                new ActivityCompletedRule("PLSQL101", "PL/SQL")
        ));
        Course capCourse = ensureCourse(
                mainEst.getId(), sem4.getId(), "CAP401", 1, "CAP-401",
                "Cloud Architecture Capstone",
                "Design, containerize, monitor, and load-test an end-to-end production system.",
                "en", PublicationStatus.PUBLISHED, 40, "CAP2026",
                GamificationConfig.fullGame(), capRule, instructor.getId()
        );
        CourseModule capMod = ensureModule(mainEst.getId(), capCourse.getId(), "CAP401-M1", "Production Launch & Verification", "Ship resilient architectures with full telemetry.", 1, null);
        ensureLesson(mainEst.getId(), capMod.getId(), "CAP401-L1", "Containers, CI/CD & Observability",
                "## Operational Readiness\nAutomate builds, expose health probes, and monitor SLOs with dashboards.",
                LessonType.ARTICLE, 30, 0,
                List.of("Keep container images minimal, pinned, and non-root.", "Track latency, error rate, traffic, and saturation.", "Zero-downtime rollouts depend on backward-compatible migrations."),
                1, null);
        ensureLesson(mainEst.getId(), capMod.getId(), "CAP401-L2", "Load Testing & Architecture Defense",
                "## Final Validation\nStress-test critical flows under peak traffic and present trade-offs clearly.",
                LessonType.PRACTICE, 35, 0,
                List.of("Benchmark realistic concurrency patterns with k6.", "Eliminate single points of failure before launch.", "Document rollback and disaster-recovery runbooks."),
                2, null);

        // Seed Advanced Test Learner (learner@eduflow.dev):
        // Passed/completed ALL 5 Sem 1 prerequisite courses -> Sem 2 courses are UNLOCKED, Sem 3–4 are LOCKED.
        seedCompletedCourse(mainEst.getId(), advancedLearner.getId(), groupA.getId(), algo, List.of(algoL1, algoL2), 90.0);
        seedCompletedCourse(mainEst.getId(), advancedLearner.getId(), groupA.getId(), cCourse, List.of(cL1, cL2), 86.0);
        seedCompletedCourse(mainEst.getId(), advancedLearner.getId(), groupA.getId(), javaCourse, List.of(javaL1, javaL2), 92.0);
        seedCompletedCourse(mainEst.getId(), advancedLearner.getId(), groupA.getId(), pythonCourse, List.of(pyL1, pyL2), 88.0);
        seedCompletedCourse(mainEst.getId(), advancedLearner.getId(), groupA.getId(), sqlCourse, List.of(sqlL1, sqlL2), 94.0);
        // Enroll Advanced Test Learner in PL/SQL as ACTIVE (0% completed) so it is immediately playable
        ensureEnrollment(mainEst.getId(), advancedLearner.getId(), plsql.getId(), groupA.getId(), EnrollmentSource.INDIVIDUAL, EnrollmentStatus.ACTIVE);

        // Fresh Test Learner (fresh@eduflow.dev):
        // Has completed NONE of the courses — all Sem 2–4 courses stay strictly LOCKED!

        log.info("EduFlow dev/testing 12-course skill tree DAG & test accounts reconciled successfully.");
    }

    private void seedCompletedCourse(UUID estId, UUID learnerId, UUID groupId, Course course, List<Lesson> lessons, double score) {
        ensureEnrollment(estId, learnerId, course.getId(), groupId, EnrollmentSource.GROUP_CSV, EnrollmentStatus.COMPLETED);
        for (Lesson lesson : lessons) {
            if (progressRepository.findByLearnerIdAndLessonId(learnerId, lesson.getId()).isEmpty()) {
                LessonProgress lp = new LessonProgress();
                lp.setEstablishmentId(estId);
                lp.setLearnerId(learnerId);
                lp.setLessonId(lesson.getId());
                lp.setLessonStableKey(lesson.getStableKey());
                lp.setCourseStableKey(course.getStableKey());
                lp.setStatus(ProgressStatus.COMPLETED);
                lp.setCumulativeActiveSeconds(1200);
                lp.setVideoResumePositionSeconds(lesson.getVideoDurationSeconds());
                lp.setScorePercentage(score);
                lp.setCompletedAt(Instant.now());
                progressRepository.save(lp);
            }
        }
    }

    private User ensureUser(UUID estId, String email, String fullName, Role role, String lang, String passwordHash) {
        return userRepository.findByEstablishmentIdAndEmailIgnoreCase(estId, email).orElseGet(() -> {
            User u = new User();
            u.setEstablishmentId(estId);
            u.setEmail(email);
            u.setFullName(fullName);
            u.setRole(role);
            u.setPreferredLanguage(lang);
            u.setPasswordHash(passwordHash);
            u.setActive(true);
            return userRepository.save(u);
        });
    }

    private StudentGroup ensureGroup(UUID estId, String code, String name, String academicYear) {
        return groupRepository.findAllByEstablishmentIdOrderByCodeAsc(estId).stream()
                .filter(g -> code.equalsIgnoreCase(g.getCode()))
                .findFirst()
                .orElseGet(() -> {
                    StudentGroup g = new StudentGroup();
                    g.setEstablishmentId(estId);
                    g.setCode(code);
                    g.setName(name);
                    g.setAcademicYear(academicYear);
                    return groupRepository.save(g);
                });
    }

    private void ensureMember(UUID groupId, UUID learnerId) {
        if (!groupMembershipRepository.existsByGroupIdAndLearnerId(groupId, learnerId)) {
            GroupMembership m = new GroupMembership();
            m.setGroupId(groupId);
            m.setLearnerId(learnerId);
            groupMembershipRepository.save(m);
        }
    }

    private void ensureInstructor(UUID groupId, UUID instructorId) {
        if (!groupInstructorRepository.existsByGroupIdAndInstructorId(groupId, instructorId)) {
            GroupInstructor gi = new GroupInstructor();
            gi.setGroupId(groupId);
            gi.setInstructorId(instructorId);
            groupInstructorRepository.save(gi);
        }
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

    private Semester ensureSemester(UUID estId, UUID curriculumId, String stableKey, String title, int orderIndex) {
        return semesterRepository.findAllByCurriculumIdOrderByOrderIndexAsc(curriculumId).stream()
                .filter(s -> stableKey.equals(s.getStableKey()))
                .findFirst()
                .orElseGet(() -> {
                    Semester s = new Semester();
                    s.setEstablishmentId(estId);
                    s.setCurriculumId(curriculumId);
                    s.setStableKey(stableKey);
                    s.setTitle(title);
                    s.setOrderIndex(orderIndex);
                    return semesterRepository.save(s);
                });
    }

    private Course ensureCourse(
            UUID estId, UUID semesterId, String stableKey, int version, String code, String title,
            String desc, String lang, PublicationStatus status, Integer capacity, String accessCode,
            GamificationConfig gamificationConfig, PrerequisiteRule rule, UUID instructorId
    ) {
        return courseRepository.findTopByEstablishmentIdAndStableKeyOrderByVersionNumberDesc(estId, stableKey)
                .orElseGet(() -> {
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
                });
    }

    private CourseModule ensureModule(UUID estId, UUID courseId, String stableKey, String title, String desc, int orderIndex, PrerequisiteRule rule) {
        return moduleRepository.findAllByCourseIdOrderByOrderIndexAsc(courseId).stream()
                .filter(m -> stableKey.equals(m.getStableKey()))
                .findFirst()
                .orElseGet(() -> {
                    CourseModule m = new CourseModule();
                    m.setEstablishmentId(estId);
                    m.setCourseId(courseId);
                    m.setStableKey(stableKey);
                    m.setTitle(title);
                    m.setDescription(desc);
                    m.setOrderIndex(orderIndex);
                    m.setPrerequisiteRuleJson(jsonCodec.writePrerequisiteRule(rule));
                    return moduleRepository.save(m);
                });
    }

    private Lesson ensureLesson(
            UUID estId, UUID moduleId, String stableKey, String title, String markdown,
            LessonType type, int estMinutes, int videoSeconds, List<String> takeaways,
            int orderIndex, PrerequisiteRule rule
    ) {
        return lessonRepository.findAllByModuleIdOrderByOrderIndexAsc(moduleId).stream()
                .filter(l -> stableKey.equals(l.getStableKey()))
                .findFirst()
                .orElseGet(() -> {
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
                });
    }

    private void ensureEnrollment(UUID estId, UUID learnerId, UUID courseId, UUID groupId, EnrollmentSource source, EnrollmentStatus status) {
        if (enrollmentRepository.findByLearnerIdAndCourseId(learnerId, courseId).isEmpty()) {
            Enrollment e = new Enrollment();
            e.setEstablishmentId(estId);
            e.setLearnerId(learnerId);
            e.setCourseId(courseId);
            e.setGroupId(groupId);
            e.setSource(source);
            e.setStatus(status);
            enrollmentRepository.save(e);
        }
    }
}
