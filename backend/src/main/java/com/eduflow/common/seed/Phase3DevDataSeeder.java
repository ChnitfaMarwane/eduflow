package com.eduflow.common.seed;

import com.eduflow.auth.domain.Establishment;
import com.eduflow.auth.domain.StudentGroup;
import com.eduflow.auth.domain.User;
import com.eduflow.auth.repository.EstablishmentRepository;
import com.eduflow.auth.repository.StudentGroupRepository;
import com.eduflow.auth.repository.UserRepository;
import com.eduflow.curriculum.domain.Course;
import com.eduflow.curriculum.domain.CourseModule;
import com.eduflow.curriculum.domain.Enrollment;
import com.eduflow.curriculum.domain.EnrollmentSource;
import com.eduflow.curriculum.domain.EnrollmentStatus;
import com.eduflow.curriculum.domain.GamificationConfig;
import com.eduflow.curriculum.domain.Lesson;
import com.eduflow.curriculum.domain.LessonType;
import com.eduflow.curriculum.domain.PublicationStatus;
import com.eduflow.curriculum.domain.Semester;
import com.eduflow.curriculum.repository.CourseModuleRepository;
import com.eduflow.curriculum.repository.CourseRepository;
import com.eduflow.curriculum.repository.EnrollmentRepository;
import com.eduflow.curriculum.repository.LessonRepository;
import com.eduflow.curriculum.repository.SemesterRepository;
import com.eduflow.curriculum.service.CurriculumJsonCodec;
import com.eduflow.gamification.api.GamificationDtos.BossQuestionOption;
import com.eduflow.gamification.api.GamificationDtos.StoredBossQuestion;
import com.eduflow.gamification.domain.BossEncounter;
import com.eduflow.gamification.domain.BossType;
import com.eduflow.gamification.domain.PlayerProfile;
import com.eduflow.gamification.domain.RankTier;
import com.eduflow.gamification.domain.UiSkin;
import com.eduflow.gamification.repository.BossEncounterRepository;
import com.eduflow.gamification.repository.PlayerProfileRepository;
import com.eduflow.gamification.service.LeaderboardService;
import com.eduflow.gamification.service.PlayerProfileService;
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
import java.util.List;
import java.util.UUID;

/**
 * Idempotent Phase 3 dev data seeder:
 * - Full "PL/SQL Mastery" demo course with 5 Chapters, 5 learning steps per chapter (25 lessons),
 *   5 Chapter Bosses, and 1 Final Course Boss with original practice & critical-hit ambush questions.
 * - Chapter Bosses & Final Bosses for existing CS-101, CS-102, and CS-103 courses.
 * - Initial Player Profiles & Redis Leaderboard hydration for demo learners and staff.
 */
@Component
@Order(3)
@ConditionalOnProperty(name = "eduflow.seed.enabled", havingValue = "true")
public class Phase3DevDataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(Phase3DevDataSeeder.class);

    private final EstablishmentRepository establishmentRepository;
    private final UserRepository userRepository;
    private final StudentGroupRepository groupRepository;
    private final SemesterRepository semesterRepository;
    private final CourseRepository courseRepository;
    private final CourseModuleRepository moduleRepository;
    private final LessonRepository lessonRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final BossEncounterRepository bossRepository;
    private final PlayerProfileRepository profileRepository;
    private final LeaderboardService leaderboardService;
    private final CurriculumJsonCodec jsonCodec;
    private final ObjectMapper objectMapper;

    public Phase3DevDataSeeder(
            EstablishmentRepository establishmentRepository,
            UserRepository userRepository,
            StudentGroupRepository groupRepository,
            SemesterRepository semesterRepository,
            CourseRepository courseRepository,
            CourseModuleRepository moduleRepository,
            LessonRepository lessonRepository,
            EnrollmentRepository enrollmentRepository,
            BossEncounterRepository bossRepository,
            PlayerProfileRepository profileRepository,
            LeaderboardService leaderboardService,
            CurriculumJsonCodec jsonCodec,
            ObjectMapper objectMapper
    ) {
        this.establishmentRepository = establishmentRepository;
        this.userRepository = userRepository;
        this.groupRepository = groupRepository;
        this.semesterRepository = semesterRepository;
        this.courseRepository = courseRepository;
        this.moduleRepository = moduleRepository;
        this.lessonRepository = lessonRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.bossRepository = bossRepository;
        this.profileRepository = profileRepository;
        this.leaderboardService = leaderboardService;
        this.jsonCodec = jsonCodec;
        this.objectMapper = objectMapper;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        Establishment mainEst = establishmentRepository.findByCode("EDUFLOW-MAIN").orElse(null);
        if (mainEst == null) {
            return;
        }

        User learner1 = userRepository.findByEstablishmentIdAndEmailIgnoreCase(mainEst.getId(), "learner@eduflow.dev").orElse(null);
        User learner2 = userRepository.findByEstablishmentIdAndEmailIgnoreCase(mainEst.getId(), "learner2@eduflow.dev").orElse(null);
        User instructor = userRepository.findByEstablishmentIdAndEmailIgnoreCase(mainEst.getId(), "instructor@eduflow.dev").orElse(null);
        User manager = userRepository.findByEstablishmentIdAndEmailIgnoreCase(mainEst.getId(), "manager@eduflow.dev").orElse(null);
        if (learner1 == null || instructor == null) {
            return;
        }

        seedPlayerProfiles(mainEst.getId(), learner1, learner2, instructor, manager);
        seedPlSqlMasteryCourse(mainEst.getId(), learner1, learner2, instructor);
        seedBossesForExistingCourses(mainEst.getId());
    }

    private void seedPlayerProfiles(UUID estId, User learner1, User learner2, User instructor, User manager) {
        ensureProfile(estId, learner1.getId(), 1450L, 180, "explorer-1", List.of("FIRST_LESSON_STEP", "DAILY_EXPLORER"));
        if (learner2 != null) {
            ensureProfile(estId, learner2.getId(), 1820L, 240, "scholar-2", List.of("FIRST_LESSON_STEP", "CHAPTER_BOSS_SLAYER"));
        }
        ensureProfile(estId, instructor.getId(), 3680L, 520, "guild-master", List.of("GUILD_MENTOR", "COURSE_CITADEL_CHAMPION"));
        if (manager != null) {
            ensureProfile(estId, manager.getId(), 2240L, 310, "architect-1", List.of("CURRICULUM_ARCHITECT"));
        }
    }

    private void ensureProfile(UUID estId, UUID userId, long xp, int coins, String avatarId, List<String> badges) {
        PlayerProfile profile = profileRepository.findByUserId(userId).orElseGet(() -> {
            PlayerProfile p = new PlayerProfile();
            p.setEstablishmentId(estId);
            p.setUserId(userId);
            p.setUiSkin(UiSkin.GAME);
            p.setXp(xp);
            p.setLevel(PlayerProfileService.calculateLevel(xp));
            p.setRankTier(RankTier.fromXp(xp));
            p.setAvatarId(avatarId);
            p.setCoins(coins);
            p.setBadgesJson(objectMapper.writeValueAsString(badges));
            return profileRepository.save(p);
        });
        leaderboardService.updateScore(estId, userId, profile.getXp(), profile.getRankTier());
    }

    private void seedPlSqlMasteryCourse(UUID estId, User learner1, User learner2, User instructor) {
        if (courseRepository.findTopByEstablishmentIdAndStableKeyOrderByVersionNumberDesc(estId, "PLSQL101").isPresent()) {
            return;
        }

        log.info("Seeding Phase 3 'PL/SQL Mastery' 5-chapter adventure course & bosses...");

        UUID sem1Id = courseRepository.findTopByEstablishmentIdAndStableKeyOrderByVersionNumberDesc(estId, "CS101")
                .map(Course::getSemesterId)
                .orElseGet(() -> semesterRepository.findAll().stream().findFirst().map(Semester::getId).orElse(null));

        Course plsql = new Course();
        plsql.setEstablishmentId(estId);
        plsql.setSemesterId(sem1Id);
        plsql.setStableKey("PLSQL101");
        plsql.setVersionNumber(1);
        plsql.setCode("PLSQL-101");
        plsql.setTitle("PL/SQL Mastery");
        plsql.setDescription("Master Oracle PL/SQL across 5 adventure chapters: anonymous blocks, cursors, packages, triggers, and high-speed bulk collections—each guarded by a Chapter Boss.");
        plsql.setLanguage("en");
        plsql.setPublicationStatus(PublicationStatus.PUBLISHED);
        plsql.setMaxCapacity(60);
        plsql.setAccessCode("PLSQL2026");
        plsql.setGamificationConfigJson(jsonCodec.writeGamificationConfig(GamificationConfig.fullGame()));
        plsql.setInstructorId(instructor.getId());
        plsql.setPublishedAt(Instant.now());
        plsql = courseRepository.save(plsql);

        // Enroll learner1 and learner2 so PL/SQL Mastery is immediately playable on localhost
        UUID groupAId = groupRepository.findAllByEstablishmentIdOrderByCodeAsc(estId).stream()
                .findFirst().map(StudentGroup::getId).orElse(null);
        enrollIfMissing(estId, learner1.getId(), plsql.getId(), groupAId);
        if (learner2 != null) {
            enrollIfMissing(estId, learner2.getId(), plsql.getId(), null);
        }

        // === CHAPTER 1: PL/SQL Block Architecture & Variables ===
        CourseModule ch1 = createModule(estId, plsql.getId(), "PLSQL-CH1",
                "Chapter 1: Block Architecture & Variables",
                "Anonymous blocks, DECLARE/BEGIN/EXCEPTION/END structure, %TYPE, and %ROWTYPE anchors.", 1);
        createLesson(estId, ch1.getId(), "PLSQL-1-1", "Anatomy of an Anonymous Block",
                "## Anonymous Block Structure\nEvery PL/SQL block has an optional `DECLARE` section, a mandatory `BEGIN ... END;` executable block, and an optional `EXCEPTION` section.",
                LessonType.ARTICLE, 10, List.of(
                        "BEGIN and END are the only mandatory keywords in a PL/SQL block.",
                        "DECLARE introduces local variables, constants, and cursors.",
                        "Every PL/SQL statement terminates with a semicolon (;)."
                ), 1);
        createLesson(estId, ch1.getId(), "PLSQL-1-2", "Scalar Data Types & Constants",
                "## Scalar Types\nUse `NUMBER`, `VARCHAR2`, `DATE`, `BOOLEAN`, and `PLS_INTEGER` for fast arithmetic. Mark immutable values with `CONSTANT`.",
                LessonType.VIDEO, 12, List.of(
                        "PLS_INTEGER uses machine arithmetic and outperforms NUMBER in loops.",
                        "CONSTANT variables must be initialized at declaration time.",
                        "BOOLEAN exists in PL/SQL (TRUE, FALSE, NULL) even in older SQL dialects."
                ), 2);
        createLesson(estId, ch1.getId(), "PLSQL-1-3", "Anchored Types with %TYPE and %ROWTYPE",
                "## Schema-Resilient Declarations\nAnchor variables to table columns via `employees.salary%TYPE` and full rows via `employees%ROWTYPE` so schema migrations never break your code.",
                LessonType.ARTICLE, 12, List.of(
                        "%TYPE inherits a column's exact data type and precision automatically.",
                        "%ROWTYPE declares a record matching every column of a table or cursor.",
                        "Anchored declarations prevent silent truncation bugs after ALTER TABLE."
                ), 3);
        createLesson(estId, ch1.getId(), "PLSQL-1-4", "SELECT INTO & Bind Variables",
                "## Fetching Single Rows\n`SELECT col INTO v_var FROM tbl WHERE ...` must return exactly one row; otherwise Oracle raises `NO_DATA_FOUND` or `TOO_MANY_ROWS`.",
                LessonType.PRACTICE, 15, List.of(
                        "SELECT INTO expects exactly 1 row from the query.",
                        "Zero rows raise NO_DATA_FOUND; multiple rows raise TOO_MANY_ROWS.",
                        "Bind variables avoid hard SQL reparsing and prevent SQL injection."
                ), 4);
        createLesson(estId, ch1.getId(), "PLSQL-1-5", "Nested Blocks, Scope & Labels",
                "## Lexical Scope\nInner blocks can read outer variables. Prefix block labels (`<<outer>>`) to disambiguate shadowed variable names.",
                LessonType.QUIZ, 10, List.of(
                        "Inner blocks inherit visibility of outer block variables.",
                        "Outer blocks cannot reference variables declared inside an inner block.",
                        "Block labels like <<outer>>.v_total resolve shadowed identifiers cleanly."
                ), 5);

        saveBoss(estId, plsql.getId(), ch1.getId(), BossType.CHAPTER_BOSS,
                "The Block Sentinel", "Guardian of DECLARE & %TYPE", "emerald", "🛡️",
                120, 70, 150, 75, 50,
                List.of(
                        q("p1-q1", "Which section of a PL/SQL block is strictly mandatory?",
                                List.of(o("a", "BEGIN ... END"), o("b", "DECLARE"), o("c", "EXCEPTION"), o("d", "PRAGMA")),
                                "a", "EASY", "Only the executable BEGIN ... END section is mandatory."),
                        q("p1-q2", "What does the `%TYPE` attribute accomplish when declaring a variable?",
                                List.of(o("a", "Anchors the variable to a column's or variable's data type"), o("b", "Converts a string to a number"), o("c", "Creates a new database table"), o("d", "Locks the row for update")),
                                "a", "EASY", "%TYPE dynamically inherits the data type of a referenced column or variable."),
                        q("p1-q3", "Which exception is raised if `SELECT ... INTO` returns 0 rows?",
                                List.of(o("a", "NO_DATA_FOUND"), o("b", "ZERO_DIVIDE"), o("c", "TOO_MANY_ROWS"), o("d", "VALUE_ERROR")),
                                "a", "MEDIUM", "Oracle raises NO_DATA_FOUND when SELECT INTO matches zero rows."),
                        q("p1-q4", "Which integer type uses native machine arithmetic for fastest loop counters?",
                                List.of(o("a", "PLS_INTEGER"), o("b", "VARCHAR2"), o("c", "CLOB"), o("d", "RAW")),
                                "a", "MEDIUM", "PLS_INTEGER uses hardware integer arithmetic rather than library decimal math.")
                ),
                List.of(
                        q("p1-amb1", "CRITICAL AMBUSH: If an inner block declares `v_x` shadowing an outer `v_x`, how can the inner block read the outer `v_x`?",
                                List.of(o("a", "Qualify it with the outer block label, e.g. <<outer>> and outer.v_x"), o("b", "Use SUPER.v_x"), o("c", "Use GLOBAL.v_x"), o("d", "It is impossible in PL/SQL")),
                                "a", "HARD", "Labeling the outer block (<<outer>>) lets inner blocks reference outer.v_x.")
                ));

        // === CHAPTER 2: Control Structures, Loops & Cursors ===
        CourseModule ch2 = createModule(estId, plsql.getId(), "PLSQL-CH2",
                "Chapter 2: Control Flow, Loops & Cursors",
                "IF/CASE branching, FOR/WHILE loops, implicit SQL% attributes, and explicit cursors.", 2);
        createLesson(estId, ch2.getId(), "PLSQL-2-1", "IF-ELSIF-ELSE & Searched CASE",
                "## Conditional Logic\nRemember that `ELSIF` has no second E in PL/SQL! Use `CASE` expressions for clean multi-branch assignments.",
                LessonType.ARTICLE, 10, List.of(
                        "PL/SQL spells the branch keyword ELSIF (not ELSEIF).",
                        "A CASE statement raises CASE_NOT_FOUND if no branch matches and ELSE is omitted.",
                        "NULL comparisons evaluate to UNKNOWN; always use IS NULL / IS NOT NULL."
                ), 1);
        createLesson(estId, ch2.getId(), "PLSQL-2-2", "Basic, WHILE & Numeric FOR Loops",
                "## Iteration Patterns\nUse `EXIT WHEN` inside basic loops, or `FOR i IN REVERSE 1..10 LOOP` for bounded iteration with an automatically declared loop index.",
                LessonType.VIDEO, 14, List.of(
                        "Numeric FOR loop indices are implicitly declared and read-only.",
                        "REVERSE iterates from the upper bound down to the lower bound (still written 1..10).",
                        "CONTINUE WHEN skips to the next iteration without exiting the loop."
                ), 2);
        createLesson(estId, ch2.getId(), "PLSQL-2-3", "Implicit Cursors & SQL%ROWCOUNT",
                "## Tracking DML Impact\nEvery DML statement opens an implicit cursor `SQL`. Inspect `SQL%ROWCOUNT`, `SQL%FOUND`, and `SQL%NOTFOUND` immediately after execution.",
                LessonType.ARTICLE, 12, List.of(
                        "SQL%ROWCOUNT returns the number of rows affected by the most recent DML.",
                        "SQL%ISOPEN is always FALSE for implicit cursors because Oracle auto-closes them.",
                        "Check SQL%ROWCOUNT immediately before running another SQL statement."
                ), 3);
        createLesson(estId, ch2.getId(), "PLSQL-2-4", "Explicit Cursors: OPEN, FETCH, CLOSE",
                "## Multi-Row Queries\nExplicit cursors follow a 4-step lifecycle: `DECLARE`, `OPEN`, `FETCH ... INTO`, and `CLOSE` to release private SQL memory.",
                LessonType.PRACTICE, 15, List.of(
                        "Explicit cursors process multi-row result sets one row or batch at a time.",
                        "Exit the fetch loop right after FETCH using EXIT WHEN cur%NOTFOUND.",
                        "Always CLOSE explicit cursors to avoid ORA-01000 maximum open cursors."
                ), 4);
        createLesson(estId, ch2.getId(), "PLSQL-2-5", "Cursor FOR Loops & Parameterized Cursors",
                "## Concise & Safe Iteration\n`FOR rec IN cur_emp(10) LOOP` automatically opens, fetches, declares `rec`, and closes the cursor even if an exception occurs.",
                LessonType.QUIZ, 12, List.of(
                        "Cursor FOR loops automatically OPEN, FETCH, and CLOSE the cursor.",
                        "Parameterized cursors accept formal parameters (without length constraints).",
                        "Cursor FOR loops eliminate cursor leak bugs on early exits."
                ), 5);

        saveBoss(estId, plsql.getId(), ch2.getId(), BossType.CHAPTER_BOSS,
                "Cursor Hydragon", "Master of Loops & Result Sets", "sky", "🐉",
                140, 70, 175, 85, 60,
                List.of(
                        q("p2-q1", "Which attribute returns the number of rows modified by the most recent `UPDATE` statement?",
                                List.of(o("a", "SQL%ROWCOUNT"), o("b", "SQL%COUNT"), o("c", "SQL%UPDATED"), o("d", "SQL%ROWS")),
                                "a", "EASY", "SQL%ROWCOUNT reports the number of rows affected by the last implicit SQL statement."),
                        q("p2-q2", "What is a major advantage of a Cursor `FOR` loop over manual `OPEN/FETCH/CLOSE`?",
                                List.of(o("a", "It automatically opens, fetches into an implicit record, and closes the cursor"), o("b", "It skips database locks"), o("c", "It disables exceptions"), o("d", "It commits after every row")),
                                "a", "EASY", "Cursor FOR loops handle OPEN, FETCH, and CLOSE automatically."),
                        q("p2-q3", "In a numeric `FOR i IN REVERSE 1..5 LOOP`, what is the first value of `i`?",
                                List.of(o("a", "5"), o("b", "1"), o("c", "0"), o("d", "Syntax error")),
                                "a", "MEDIUM", "REVERSE iterates from the upper bound (5) down to the lower bound (1)."),
                        q("p2-q4", "What happens when a `CASE` statement has no matching `WHEN` branch and no `ELSE` clause?",
                                List.of(o("a", "CASE_NOT_FOUND exception is raised"), o("b", "Execution continues silently"), o("c", "It returns NULL"), o("d", "It rolls back the transaction")),
                                "a", "MEDIUM", "Unlike CASE expressions (which return NULL), CASE statements raise CASE_NOT_FOUND.")
                ),
                List.of(
                        q("p2-amb1", "CRITICAL AMBUSH: Why is `SQL%ISOPEN` always `FALSE` when checked after an `UPDATE` statement?",
                                List.of(o("a", "Oracle automatically closes the implicit SQL cursor immediately after execution"), o("b", "UPDATE does not use a cursor"), o("c", "SQL%ISOPEN only works in triggers"), o("d", "It requires AUTONOMOUS_TRANSACTION")),
                                "a", "HARD", "Implicit cursors are closed by Oracle as soon as the SQL statement finishes.")
                ));

        // === CHAPTER 3: Procedures, Functions & Packages ===
        CourseModule ch3 = createModule(estId, plsql.getId(), "PLSQL-CH3",
                "Chapter 3: Procedures, Functions & Packages",
                "Modular subprograms, IN/OUT/IN OUT parameter modes, package specs vs bodies, and state.", 3);
        createLesson(estId, ch3.getId(), "PLSQL-3-1", "Stored Procedures & Parameter Modes",
                "## Reusable Procedures\nProcedures perform actions using `IN` (read-only default), `OUT` (write-only return), and `IN OUT` parameters.",
                LessonType.ARTICLE, 12, List.of(
                        "IN is the default parameter mode and behaves as a read-only constant inside the procedure.",
                        "OUT parameters return values to the caller and must be passed as variables.",
                        "Named notation (p_id => 42) makes calls readable and order-independent."
                ), 1);
        createLesson(estId, ch3.getId(), "PLSQL-3-2", "Stored Functions & SQL Purity",
                "## Returning Values\nFunctions MUST include a `RETURN` clause and return a value on every execution path. Pure functions can be invoked directly inside `SELECT` queries.",
                LessonType.VIDEO, 12, List.of(
                        "Functions must declare a RETURN data type in their header.",
                        "Functions called from SQL SELECT statements cannot perform DML on the queried table.",
                        "DETERMINISTIC hints allow Oracle to cache results for identical inputs."
                ), 2);
        createLesson(estId, ch3.getId(), "PLSQL-3-3", "Package Specification vs Package Body",
                "## Encapsulation in PL/SQL\nA package separates its public API (`CREATE PACKAGE`) from its private implementation (`CREATE PACKAGE BODY`), reducing dependency recompilation.",
                LessonType.ARTICLE, 15, List.of(
                        "The Package Specification defines the public interface (procedures, types, constants).",
                        "The Package Body hides private helpers and implementation details.",
                        "Editing only the Package Body avoids invalidating dependent callers."
                ), 3);
        createLesson(estId, ch3.getId(), "PLSQL-3-4", "Subprogram Overloading & Session State",
                "## Overloading & Package Globals\nPackages allow multiple subprograms with the same name but different parameter signatures. Package-level variables persist for the duration of a database session.",
                LessonType.PRACTICE, 15, List.of(
                        "Overloaded subprograms must differ in number, order, or data type family of parameters.",
                        "Package variables retain their state across calls within the same user session.",
                        "Use SERIALLY_REUSABLE pragma when session-persistent memory should be freed after each call."
                ), 4);
        createLesson(estId, ch3.getId(), "PLSQL-3-5", "Invoker's Rights (AUTHID CURRENT_USER)",
                "## Security Context\nBy default, stored units run with Definer's Rights (`AUTHID DEFINER`). Use `AUTHID CURRENT_USER` for shared utility packages operating on caller schemas.",
                LessonType.QUIZ, 12, List.of(
                        "AUTHID DEFINER executes with the privileges of the package owner.",
                        "AUTHID CURRENT_USER executes with the privileges and schema resolution of the caller.",
                        "NOCOPY passes large OUT/IN OUT collections by reference for speed."
                ), 5);

        saveBoss(estId, plsql.getId(), ch3.getId(), BossType.CHAPTER_BOSS,
                "Package Warden", "Keeper of Encapsulation & Signatures", "violet", "⚔️",
                150, 70, 200, 95, 70,
                List.of(
                        q("p3-q1", "What is the default parameter mode in a PL/SQL procedure if none is specified?",
                                List.of(o("a", "IN"), o("b", "OUT"), o("c", "IN OUT"), o("d", "NOCOPY")),
                                "a", "EASY", "Parameters default to IN mode, which is read-only inside the subprogram."),
                        q("p3-q2", "Why does modifying only a Package Body minimize recompilation cascades?",
                                List.of(o("a", "Dependent objects rely on the Package Specification signature, not the body"), o("b", "Bodies are never compiled"), o("c", "Oracle disables dependencies on packages"), o("d", "Bodies run on the client")),
                                "a", "MEDIUM", "Callers depend on the Package Specification, so internal body edits don't invalidate them."),
                        q("p3-q3", "How long does a package-level global variable retain its value by default?",
                                List.of(o("a", "For the entire duration of the user's database session"), o("b", "Only for one SQL statement"), o("c", "Forever across all users"), o("d", "Only inside a single loop")),
                                "a", "MEDIUM", "Package state is instantiated per session and persists until session end."),
                        q("p3-q4", "Which clause makes a stored unit execute with the caller's privileges instead of the owner's?",
                                List.of(o("a", "AUTHID CURRENT_USER"), o("b", "AUTHID DEFINER"), o("c", "PRAGMA INLINE"), o("d", "DETERMINISTIC")),
                                "a", "MEDIUM", "AUTHID CURRENT_USER enables Invoker's Rights.")
                ),
                List.of(
                        q("p3-amb1", "CRITICAL AMBUSH: What risk must you watch out for when adding the `NOCOPY` compiler hint to an `IN OUT` parameter?",
                                List.of(o("a", "If an unhandled exception occurs mid-procedure, partial mutations remain visible to the caller"), o("b", "The procedure cannot return values"), o("c", "It forces a full table scan"), o("d", "It disables transaction rollback")),
                                "a", "HARD", "Because NOCOPY passes by reference, caller variables aren't restored automatically if the subprogram aborts.")
                ));

        // === CHAPTER 4: Exception Handling & Triggers ===
        CourseModule ch4 = createModule(estId, plsql.getId(), "PLSQL-CH4",
                "Chapter 4: Exceptions & Database Triggers",
                "Predefined/user exceptions, RAISE_APPLICATION_ERROR, DML triggers, and mutating tables.", 4);
        createLesson(estId, ch4.getId(), "PLSQL-4-1", "Predefined Exceptions & WHEN OTHERS",
                "## Defensive Error Handling\nHandle specific exceptions (`NO_DATA_FOUND`, `DUP_VAL_ON_INDEX`) first. Always log `SQLCODE`, `SQLERRM`, and `DBMS_UTILITY.FORMAT_ERROR_BACKTRACE` in `WHEN OTHERS`.",
                LessonType.ARTICLE, 12, List.of(
                        "WHEN OTHERS must always be the final handler in an EXCEPTION block.",
                        "Swallowing WHEN OTHERS without logging or re-raising hides production bugs.",
                        "FORMAT_ERROR_BACKTRACE pinpoints the exact line number where the error originated."
                ), 1);
        createLesson(estId, ch4.getId(), "PLSQL-4-2", "Custom Exceptions & PRAGMA EXCEPTION_INIT",
                "## Domain Error Mapping\nBind unnamed Oracle error numbers (like `-2292` child record found) to readable names using `PRAGMA EXCEPTION_INIT(e_child_exists, -2292)`.",
                LessonType.VIDEO, 14, List.of(
                        "PRAGMA EXCEPTION_INIT associates a custom exception name with an Oracle ORA- error code.",
                        "RAISE_APPLICATION_ERROR accepts custom codes strictly between -20000 and -20999.",
                        "User-defined exceptions propagate up the call stack until caught."
                ), 2);
        createLesson(estId, ch4.getId(), "PLSQL-4-3", "Row-Level vs Statement-Level Triggers",
                "## Event-Driven Table Logic\nUse `BEFORE/AFTER INSERT OR UPDATE OR DELETE` triggers. Add `FOR EACH ROW` to access `:NEW` and `:OLD` column values.",
                LessonType.ARTICLE, 15, List.of(
                        "FOR EACH ROW triggers fire once per affected row and expose :OLD and :NEW.",
                        "Statement-level triggers fire once per DML statement even if 0 rows match.",
                        "Use BEFORE triggers to sanitize or populate :NEW audit columns."
                ), 3);
        createLesson(estId, ch4.getId(), "PLSQL-4-4", "Mutating Table Errors & Compound Triggers",
                "## Solving ORA-04091\nA row-level trigger cannot query the same table currently being modified (`ORA-04091`). Use a `COMPOUND TRIGGER` to collect keys per row and process them in `AFTER STATEMENT`.",
                LessonType.PRACTICE, 15, List.of(
                        "ORA-04091 occurs when a row-level trigger queries or modifies its own mutating table.",
                        "Compound triggers share state across BEFORE/AFTER EACH ROW and AFTER STATEMENT.",
                        "Never issue COMMIT or ROLLBACK directly inside a normal DML trigger."
                ), 4);
        createLesson(estId, ch4.getId(), "PLSQL-4-5", "Autonomous Transactions for Audit Logging",
                "## Guaranteed Audit Trails\n`PRAGMA AUTONOMOUS_TRANSACTION` lets an error-logging procedure commit its audit row independently even when the parent transaction rolls back.",
                LessonType.QUIZ, 12, List.of(
                        "Autonomous transactions run in an independent transaction context.",
                        "An autonomous procedure must explicitly COMMIT or ROLLBACK before returning.",
                        "Ideal for immutable audit logs and error telemetry, never for normal business writes."
                ), 5);

        saveBoss(estId, plsql.getId(), ch4.getId(), BossType.CHAPTER_BOSS,
                "Trigger Phantom", "Specter of ORA-04091 & Audit Traps", "amber", "👻",
                160, 70, 225, 100, 80,
                List.of(
                        q("p4-q1", "What is the valid error-number range for `RAISE_APPLICATION_ERROR`?",
                                List.of(o("a", "-20000 to -20999"), o("b", "-1 to -999"), o("c", "100 to 999"), o("d", "-50000 to -59999")),
                                "a", "EASY", "Oracle reserves error numbers -20000 through -20999 for application errors."),
                        q("p4-q2", "Which clause is required in a DML trigger to access `:NEW` and `:OLD` bind values?",
                                List.of(o("a", "FOR EACH ROW"), o("b", "BEFORE STATEMENT"), o("c", "PRAGMA INLINE"), o("d", "INSTEAD OF")),
                                "a", "EASY", ":NEW and :OLD are only available in row-level triggers (FOR EACH ROW)."),
                        q("p4-q3", "What causes the famous `ORA-04091: table is mutating` error?",
                                List.of(o("a", "A row-level trigger querying the same table currently being modified"), o("b", "Dividing by zero in a trigger"), o("c", "Using %TYPE in a trigger"), o("d", "Missing a semicolon")),
                                "a", "MEDIUM", "Row-level triggers cannot read a table that is actively mid-modification."),
                        q("p4-q4", "When is `PRAGMA AUTONOMOUS_TRANSACTION` legitimately recommended?",
                                List.of(o("a", "Persisting an error/audit log entry even if the main transaction rolls back"), o("b", "Replacing all foreign keys"), o("c", "Speeding up SELECT queries"), o("d", "Bypassing user passwords")),
                                "a", "MEDIUM", "Autonomous transactions isolate audit/error logging commits from caller rollbacks.")
                ),
                List.of(
                        q("p4-amb1", "CRITICAL AMBUSH: How does a `COMPOUND TRIGGER` cleanly resolve `ORA-04091`?",
                                List.of(o("a", "Collects row keys in AFTER EACH ROW and queries the table safely in AFTER STATEMENT"), o("b", "Forces a COMMIT inside AFTER EACH ROW"), o("c", "Disables all constraints on the table"), o("d", "Converts the table to read-only")),
                                "a", "HARD", "By deferring the table query to the AFTER STATEMENT timing point, the table is no longer mutating.")
                ));

        // === CHAPTER 5: Collections, Bulk Collect & Performance Tuning ===
        CourseModule ch5 = createModule(estId, plsql.getId(), "PLSQL-CH5",
                "Chapter 5: Collections, Bulk Collect & Tuning",
                "Associative arrays, nested tables, BULK COLLECT + LIMIT, FORALL, and SAVE EXCEPTIONS.", 5);
        createLesson(estId, ch5.getId(), "PLSQL-5-1", "Associative Arrays, Nested Tables & VARRAYs",
                "## Choosing the Right Collection\nUse Associative Arrays (`INDEX BY PLS_INTEGER/VARCHAR2`) for in-memory lookup maps, Nested Tables for unbounded SQL/PLSQL sets, and VARRAYs for small fixed-bound arrays.",
                LessonType.ARTICLE, 14, List.of(
                        "Associative arrays exist only in PL/SQL memory and can be indexed by strings or integers.",
                        "Nested tables and VARRAYs can be stored in database table columns.",
                        "Collection methods COUNT, FIRST, NEXT, and EXISTS safely navigate sparse collections."
                ), 1);
        createLesson(estId, ch5.getId(), "PLSQL-5-2", "Context Switching & BULK COLLECT",
                "## Eliminating Row-by-Row Overhead\nEvery SQL call inside a PL/SQL loop triggers a context switch between the PL/SQL and SQL engines. `BULK COLLECT` fetches batches in a single switch.",
                LessonType.VIDEO, 15, List.of(
                        "Context switches between PL/SQL and SQL engines are a primary batch bottleneck.",
                        "BULK COLLECT loads multiple rows into a collection in one engine round-trip.",
                        "Always pair BULK COLLECT with LIMIT (e.g. 100-1000) to bound PGA memory."
                ), 2);
        createLesson(estId, ch5.getId(), "PLSQL-5-3", "FORALL Bulk DML & INDICES OF",
                "## High-Speed Writes\n`FORALL i IN 1..l_ids.COUNT` binds an entire collection to one DML statement. Use `INDICES OF` when the collection is sparse after `DELETE`.",
                LessonType.PRACTICE, 15, List.of(
                        "FORALL is a bulk binding statement, not a general loop (only one DML statement).",
                        "INDICES OF safely iterates sparse collections without raising ORA-22160.",
                        "SQL%BULK_ROWCOUNT(i) reports rows modified by the i-th FORALL element."
                ), 3);
        createLesson(estId, ch5.getId(), "PLSQL-5-4", "FORALL SAVE EXCEPTIONS & SQL%BULK_EXCEPTIONS",
                "## Resilient Bulk Batches\nAdd `SAVE EXCEPTIONS` to `FORALL` so one bad row doesn't abort 10,000 valid rows. Inspect `SQL%BULK_EXCEPTIONS` in the `-24381` handler.",
                LessonType.ARTICLE, 14, List.of(
                        "SAVE EXCEPTIONS lets FORALL finish all valid elements and collects failures.",
                        "Oracle raises ORA-24381 at the end if at least one bulk DML element failed.",
                        "SQL%BULK_EXCEPTIONS(k).ERROR_INDEX identifies the exact failing collection entry."
                ), 4);
        createLesson(estId, ch5.getId(), "PLSQL-5-5", "Pipelined Table Functions & Result Cache",
                "## Streaming & Caching\nPipelined functions (`PIPE ROW`) stream rows to SQL consumers immediately with tiny memory footprints. `RESULT_CACHE` memoizes repeated pure lookups across sessions.",
                LessonType.QUIZ, 12, List.of(
                        "PIPE ROW emits rows incrementally without waiting for the entire collection to build.",
                        "RESULT_CACHE caches function results in SGA and invalidates automatically on table changes.",
                        "Combine BULK COLLECT + FORALL for 10x-50x faster ETL batch jobs."
                ), 5);

        saveBoss(estId, plsql.getId(), ch5.getId(), BossType.CHAPTER_BOSS,
                "Bulk-Bind Titan", "Colossus of PGA Memory & FORALL", "rose", "🔥",
                180, 70, 250, 120, 90,
                List.of(
                        q("p5-q1", "Why should `BULK COLLECT` always include a `LIMIT` clause on large tables?",
                                List.of(o("a", "To prevent exhausting PGA memory by fetching millions of rows at once"), o("b", "To disable indexes"), o("c", "Because Oracle rejects LIMIT > 10"), o("d", "To enable triggers")),
                                "a", "EASY", "Unbounded BULK COLLECT can exhaust session PGA memory on large tables."),
                        q("p5-q2", "What performance problem do `BULK COLLECT` and `FORALL` primarily eliminate?",
                                List.of(o("a", "Excessive context switches between the PL/SQL and SQL engines"), o("b", "Primary key constraints"), o("c", "Network DNS lookups"), o("d", "Syntax highlighting")),
                                "a", "EASY", "Bulk binding batches rows to minimize PL/SQL-to-SQL engine context switches."),
                        q("p5-q3", "Which `FORALL` clause handles sparse collections that have deleted elements?",
                                List.of(o("a", "INDICES OF"), o("b", "REVERSE"), o("c", "DISTINCT OF"), o("d", "WHERE EXISTS")),
                                "a", "MEDIUM", "INDICES OF skips missing slots in a sparse collection."),
                        q("p5-q4", "What does `FORALL ... SAVE EXCEPTIONS` do when one element fails a constraint?",
                                List.of(o("a", "Continues processing remaining rows and records errors in SQL%BULK_EXCEPTIONS"), o("b", "Silently ignores all errors forever"), o("c", "Drops the target table"), o("d", "Restarts the database")),
                                "a", "MEDIUM", "SAVE EXCEPTIONS finishes the batch, records failures in SQL%BULK_EXCEPTIONS, and raises ORA-24381.")
                ),
                List.of(
                        q("p5-amb1", "CRITICAL AMBUSH: After a `BULK COLLECT ... LIMIT 500` fetch, why should you test `EXIT WHEN l_batch.COUNT = 0` instead of `EXIT WHEN cur%NOTFOUND` immediately after FETCH?",
                                List.of(o("a", "The final partial batch sets %NOTFOUND=TRUE while still containing rows to process"), o("b", "%NOTFOUND is illegal with BULK COLLECT"), o("c", "COUNT is always 500"), o("d", "LIMIT closes the cursor early")),
                                "a", "HARD", "If the last batch has 120 rows (< 500), %NOTFOUND becomes TRUE immediately—exiting early would drop those 120 rows!")
                ));

        // === FINAL COURSE BOSS: The Oracle Citadel Overlord ===
        saveBoss(estId, plsql.getId(), null, BossType.FINAL_BOSS,
                "Oracle Citadel Overlord", "Final Mastery Boss — All 5 PL/SQL Chapters", "citadel", "👑",
                250, 70, 400, 0, 150,
                List.of(
                        q("pf-q1", "[Ch.1] Which declaration automatically tracks future data type changes of `orders.total`?",
                                List.of(o("a", "v_total orders.total%TYPE;"), o("b", "v_total NUMBER(10);"), o("c", "v_total AUTO;"), o("d", "v_total VARCHAR2(50);")),
                                "a", "EASY", "%TYPE anchors the variable to the table column's definition."),
                        q("pf-q2", "[Ch.2] Which cursor construct automatically manages OPEN, FETCH, and CLOSE?",
                                List.of(o("a", "Cursor FOR loop"), o("b", "Basic LOOP"), o("c", "GOTO label"), o("d", "EXECUTE IMMEDIATE")),
                                "a", "EASY", "Cursor FOR loops open, fetch, and close automatically."),
                        q("pf-q3", "[Ch.3] Editing only a Package Body (without changing its Specification) has what effect on callers?",
                                List.of(o("a", "Callers remain valid and do not need recompilation"), o("b", "All callers become invalid"), o("c", "Session state is shared across users"), o("d", "The package is dropped")),
                                "a", "MEDIUM", "Callers depend on the Package Specification, preserving binary compatibility."),
                        q("pf-q4", "[Ch.4] Which trigger architecture cleanly avoids `ORA-04091` mutating table errors?",
                                List.of(o("a", "COMPOUND TRIGGER deferring table queries to AFTER STATEMENT"), o("b", "Issuing COMMIT inside BEFORE EACH ROW"), o("c", "Using SELECT INTO in WHEN OTHERS"), o("d", "Removing the primary key")),
                                "a", "MEDIUM", "Compound triggers collect row data in EACH ROW and query safely in AFTER STATEMENT."),
                        q("pf-q5", "[Ch.5] Which pair of constructs minimizes PL/SQL-to-SQL context switches during ETL?",
                                List.of(o("a", "BULK COLLECT with LIMIT + FORALL"), o("b", "Nested cursors + COMMIT per row"), o("c", "GOTO + DBMS_OUTPUT"), o("d", "WHEN OTHERS + NULL")),
                                "a", "MEDIUM", "BULK COLLECT with LIMIT and FORALL batch reads and writes in minimal engine switches.")
                ),
                List.of(
                        q("pf-amb1", "FINAL CRITICAL AMBUSH: Which combination preserves an audit log row when a `FORALL ... SAVE EXCEPTIONS` batch rolls back?",
                                List.of(o("a", "Catch ORA-24381, inspect SQL%BULK_EXCEPTIONS, and log via a PRAGMA AUTONOMOUS_TRANSACTION procedure"), o("b", "Use NOCOPY on the exception handler"), o("c", "Run SQL%ISOPEN inside the trigger"), o("d", "Omit the EXCEPTION block")),
                                "a", "HARD", "Catching ORA-24381 and delegating error persistence to an autonomous transaction preserves the audit trail even on rollback.")
                ));

        log.info("PL/SQL Mastery course seeded with 5 chapters, 25 lessons, 5 Chapter Bosses, and 1 Final Boss.");
    }

    private void seedBossesForExistingCourses(UUID estId) {
        // Seed a Chapter Boss & Final Boss for CS101, CS102, CS103 if they don't have bosses yet
        seedSingleModuleCourseBoss(estId, "CS101",
                "Complexity Guardian", "Master of Big-O & Graph Traversal", "emerald", "⚔️",
                List.of(
                        q("cs101-q1", "What is the average-case lookup time complexity of a hash table?",
                                List.of(o("a", "O(1)"), o("b", "O(n)"), o("c", "O(n log n)")),
                                "a", "EASY", "Hash tables achieve O(1) average lookup via direct bucket indexing."),
                        q("cs101-q2", "Which data structure powers Breadth-First Search (BFS)?",
                                List.of(o("a", "FIFO Queue"), o("b", "LIFO Stack"), o("c", "Min-Heap")),
                                "a", "EASY", "BFS explores level by level using a FIFO queue."),
                        q("cs101-q3", "What graph property is required for a valid topological sort?",
                                List.of(o("a", "Directed Acyclic Graph (DAG)"), o("b", "Complete undirected graph"), o("c", "Negative edge weights")),
                                "a", "MEDIUM", "Cycles prevent a linear dependency ordering, so only DAGs can be topologically sorted.")
                ));

        seedSingleModuleCourseBoss(estId, "CS102",
                "Gardien ACID & 3FN", "Boss du Chapitre SQL & PostgreSQL", "sky", "🛡️",
                List.of(
                        q("cs102-q1", "Quelle forme normale élimine les dépendances transitives ?",
                                List.of(o("a", "3FN"), o("b", "1FN"), o("c", "0FN")),
                                "a", "EASY", "La 3e forme normale (3FN) supprime les dépendances transitives."),
                        q("cs102-q2", "Que signifie le « I » dans ACID ?",
                                List.of(o("a", "Isolation"), o("b", "Indexation"), o("c", "Intégrité")),
                                "a", "EASY", "ACID : Atomicité, Cohérence, Isolation, Durabilité."),
                        q("cs102-q3", "Dans PostgreSQL, quel mécanisme empêche les lectures de bloquer les écritures ?",
                                List.of(o("a", "MVCC"), o("b", "FULL LOCK"), o("c", "ROLLBACK")),
                                "a", "MEDIUM", "MVCC (Multi-Version Concurrency Control) isole les instantanés de lecture.")
                ));

        seedSingleModuleCourseBoss(estId, "CS103",
                "Kernel & TLS Mastery Check", "Module Mastery Verification (Simple Academic Mode)", "slate", "🎯",
                List.of(
                        q("cs103-q1", "Which Linux kernel feature enforces CPU and memory limits on containers?",
                                List.of(o("a", "cgroups"), o("b", "cron"), o("c", "iptables")),
                                "a", "EASY", "Control groups (cgroups) meter and limit CPU, memory, and I/O resources."),
                        q("cs103-q2", "Which kernel feature isolates PID, network, and mount trees for a container?",
                                List.of(o("a", "Namespaces"), o("b", "Swap"), o("c", "Inodes")),
                                "a", "EASY", "Linux namespaces isolate process, network, and filesystem views."),
                        q("cs103-q3", "What does TLS primarily provide for HTTP traffic?",
                                List.of(o("a", "Encryption in transit and server identity authentication"), o("b", "Database normalization"), o("c", "Memory garbage collection")),
                                "a", "MEDIUM", "TLS encrypts traffic and verifies server certificates.")
                ));
    }

    private void seedSingleModuleCourseBoss(
            UUID estId, String courseKey, String title, String subtitle, String themeKey, String emoji,
            List<StoredBossQuestion> questions
    ) {
        Course course = courseRepository.findTopByEstablishmentIdAndStableKeyOrderByVersionNumberDesc(estId, courseKey).orElse(null);
        if (course == null || bossRepository.existsByCourseId(course.getId())) {
            return;
        }
        List<CourseModule> modules = moduleRepository.findAllByCourseIdOrderByOrderIndexAsc(course.getId());
        if (modules.isEmpty()) {
            return;
        }
        CourseModule firstMod = modules.get(0);
        saveBoss(estId, course.getId(), firstMod.getId(), BossType.CHAPTER_BOSS,
                title, subtitle, themeKey, emoji, 100, 70, 150, 75, 50, questions, List.of());
    }

    private void enrollIfMissing(UUID estId, UUID learnerId, UUID courseId, UUID groupId) {
        if (enrollmentRepository.findByLearnerIdAndCourseId(learnerId, courseId).isPresent()) {
            return;
        }
        Enrollment e = new Enrollment();
        e.setEstablishmentId(estId);
        e.setLearnerId(learnerId);
        e.setCourseId(courseId);
        e.setGroupId(groupId);
        e.setSource(EnrollmentSource.GROUP_CSV);
        e.setStatus(EnrollmentStatus.ACTIVE);
        enrollmentRepository.save(e);
    }

    private CourseModule createModule(UUID estId, UUID courseId, String stableKey, String title, String desc, int orderIndex) {
        CourseModule m = new CourseModule();
        m.setEstablishmentId(estId);
        m.setCourseId(courseId);
        m.setStableKey(stableKey);
        m.setTitle(title);
        m.setDescription(desc);
        m.setOrderIndex(orderIndex);
        return moduleRepository.save(m);
    }

    private Lesson createLesson(
            UUID estId, UUID moduleId, String stableKey, String title, String markdown,
            LessonType type, int estMinutes, List<String> takeaways, int orderIndex
    ) {
        Lesson l = new Lesson();
        l.setEstablishmentId(estId);
        l.setModuleId(moduleId);
        l.setStableKey(stableKey);
        l.setTitle(title);
        l.setContentMarkdown(markdown);
        l.setLessonType(type);
        l.setEstimatedMinutes(estMinutes);
        l.setVideoDurationSeconds(type == LessonType.VIDEO ? estMinutes * 60 : 0);
        l.setKeyTakeawaysJson(jsonCodec.writeTakeaways(takeaways));
        l.setOrderIndex(orderIndex);
        return lessonRepository.save(l);
    }

    private void saveBoss(
            UUID estId, UUID courseId, UUID moduleId, BossType type,
            String title, String subtitle, String themeKey, String emoji,
            int maxHp, int passPct, int xpReward, int fastTrackBonusXp, int coinsReward,
            List<StoredBossQuestion> questions, List<StoredBossQuestion> ambushQuestions
    ) {
        BossEncounter b = new BossEncounter();
        b.setEstablishmentId(estId);
        b.setCourseId(courseId);
        b.setModuleId(moduleId);
        b.setBossType(type);
        b.setTitle(title);
        b.setSubtitle(subtitle);
        b.setThemeKey(themeKey);
        b.setAvatarEmoji(emoji);
        b.setMaxHp(maxHp);
        b.setPassThresholdPct(passPct);
        b.setXpReward(xpReward);
        b.setFastTrackBonusXp(fastTrackBonusXp);
        b.setCoinsReward(coinsReward);
        b.setQuestionsJson(objectMapper.writeValueAsString(questions));
        b.setAmbushQuestionsJson(objectMapper.writeValueAsString(ambushQuestions));
        bossRepository.save(b);
    }

    private StoredBossQuestion q(String id, String prompt, List<BossQuestionOption> options, String correct, String diff, String explanation) {
        return new StoredBossQuestion(id, prompt, options, correct, diff, explanation);
    }

    private BossQuestionOption o(String id, String text) {
        return new BossQuestionOption(id, text);
    }
}
