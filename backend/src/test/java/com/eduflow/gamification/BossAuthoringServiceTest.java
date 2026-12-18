package com.eduflow.gamification;

import com.eduflow.auth.domain.Role;
import com.eduflow.auth.security.AuthenticatedUser;
import com.eduflow.common.error.ApiException;
import com.eduflow.common.error.ResourceNotFoundException;
import com.eduflow.curriculum.domain.Course;
import com.eduflow.curriculum.domain.CourseModule;
import com.eduflow.curriculum.repository.CourseModuleRepository;
import com.eduflow.curriculum.repository.CourseRepository;
import com.eduflow.gamification.api.BossAuthoringDtos.BossDetailResponse;
import com.eduflow.gamification.api.BossAuthoringDtos.BossQuestionInput;
import com.eduflow.gamification.api.BossAuthoringDtos.BossStrikeCheckRequest;
import com.eduflow.gamification.api.BossAuthoringDtos.BossStrikeCheckResponse;
import com.eduflow.gamification.api.BossAuthoringDtos.UpsertBossRequest;
import com.eduflow.gamification.api.GamificationDtos.BossQuestionOption;
import com.eduflow.gamification.api.GamificationDtos.StoredBossQuestion;
import com.eduflow.gamification.domain.BossEncounter;
import com.eduflow.gamification.domain.BossType;
import com.eduflow.gamification.repository.BossEncounterRepository;
import com.eduflow.gamification.service.BossAuthoringService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import tools.jackson.databind.ObjectMapper;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BossAuthoringServiceTest {

    @Mock
    private CourseRepository courseRepository;
    @Mock
    private CourseModuleRepository moduleRepository;
    @Mock
    private BossEncounterRepository bossRepository;

    private ObjectMapper objectMapper;
    private BossAuthoringService service;

    private UUID establishmentId;
    private UUID courseId;
    private UUID module1Id;
    private UUID module2Id;
    private AuthenticatedUser instructor;
    private AuthenticatedUser learner;
    private Course course;
    private CourseModule module1;
    private CourseModule module2;

    @BeforeEach
    void setUp() {
        objectMapper = new ObjectMapper();
        service = new BossAuthoringService(courseRepository, moduleRepository, bossRepository, objectMapper);

        establishmentId = UUID.randomUUID();
        courseId = UUID.randomUUID();
        module1Id = UUID.randomUUID();
        module2Id = UUID.randomUUID();

        instructor = new AuthenticatedUser(UUID.randomUUID(), establishmentId, "prof@eduflow.io", "Prof Ada", Role.INSTRUCTOR);
        learner = new AuthenticatedUser(UUID.randomUUID(), establishmentId, "student@eduflow.io", "Alex Learner", Role.LEARNER);

        course = new Course();
        ReflectionTestUtils.setField(course, "id", courseId);
        course.setEstablishmentId(establishmentId);
        course.setCode("CS-301");
        course.setTitle("Distributed Systems");

        module1 = new CourseModule();
        ReflectionTestUtils.setField(module1, "id", module1Id);
        module1.setEstablishmentId(establishmentId);
        module1.setCourseId(courseId);
        module1.setTitle("Consensus & Raft");
        module1.setOrderIndex(1);

        module2 = new CourseModule();
        ReflectionTestUtils.setField(module2, "id", module2Id);
        module2.setEstablishmentId(establishmentId);
        module2.setCourseId(courseId);
        module2.setTitle("Replication & Sharding");
        module2.setOrderIndex(2);
    }

    @Test
    void listBossesOrdersChapterBossesBeforeFinalBoss() {
        BossEncounter finalBoss = bossEntity(UUID.randomUUID(), null, BossType.FINAL_BOSS, "Citadel Overlord", 250);
        BossEncounter ch2Boss = bossEntity(UUID.randomUUID(), module2Id, BossType.CHAPTER_BOSS, "Shard Hydra", 120);
        BossEncounter ch1Boss = bossEntity(UUID.randomUUID(), module1Id, BossType.CHAPTER_BOSS, "Raft Sentinel", 100);

        when(courseRepository.findByIdAndEstablishmentId(courseId, establishmentId)).thenReturn(Optional.of(course));
        when(moduleRepository.findAllByCourseIdOrderByOrderIndexAsc(courseId)).thenReturn(List.of(module1, module2));
        when(bossRepository.findAllByCourseIdAndEstablishmentId(courseId, establishmentId))
                .thenReturn(List.of(finalBoss, ch2Boss, ch1Boss));

        List<BossDetailResponse> result = service.listBosses(instructor, courseId);

        assertThat(result).extracting(BossDetailResponse::title)
                .containsExactly("Raft Sentinel", "Shard Hydra", "Citadel Overlord");
    }

    @Test
    void listBossesRejectsLearnerWith403() {
        assertThatThrownBy(() -> service.listBosses(learner, courseId))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    void upsertChapterBossAcceptsStringOptionsAndCorrectIndexIgnoringBlankTrailingOptions() {
        when(courseRepository.findByIdAndEstablishmentId(courseId, establishmentId)).thenReturn(Optional.of(course));
        when(moduleRepository.findByIdAndEstablishmentId(module1Id, establishmentId)).thenReturn(Optional.of(module1));
        when(bossRepository.findByModuleId(module1Id)).thenReturn(Optional.empty());
        when(bossRepository.save(any(BossEncounter.class))).thenAnswer(inv -> {
            BossEncounter saved = inv.getArgument(0);
            if (saved.getId() == null) {
                ReflectionTestUtils.setField(saved, "id", UUID.randomUUID());
            }
            return saved;
        });

        BossQuestionInput q1 = new BossQuestionInput(
                null,
                "Which role appends log entries in Raft?",
                List.of("Follower", "Leader", "", ""),
                null,
                1,
                null,
                "Only the elected leader handles client writes."
        );
        BossQuestionInput ambush = new BossQuestionInput(
                null,
                "What prevents split-brain elections?",
                List.of("Majority quorum", "Random sleep only"),
                null,
                0,
                null,
                "A strict majority quorum guarantees at most one leader per term."
        );

        UpsertBossRequest request = new UpsertBossRequest(
                "Raft Sentinel",
                "Guardian of Quorum",
                "emerald",
                "🛡️",
                140,
                75,
                200,
                90,
                60,
                List.of(q1),
                List.of(ambush)
        );

        BossDetailResponse response = service.upsertChapterBoss(instructor, courseId, module1Id, request);

        assertThat(response.bossType()).isEqualTo(BossType.CHAPTER_BOSS);
        assertThat(response.moduleId()).isEqualTo(module1Id);
        assertThat(response.title()).isEqualTo("Raft Sentinel");
        assertThat(response.maxHp()).isEqualTo(140);
        assertThat(response.questions()).hasSize(1);
        StoredBossQuestion savedQ = response.questions().get(0);
        assertThat(savedQ.options()).extracting(BossQuestionOption::text).containsExactly("Follower", "Leader");
        assertThat(savedQ.correctOptionId()).isEqualTo("b");
        assertThat(response.ambushQuestions()).hasSize(1);
        assertThat(response.ambushQuestions().get(0).difficulty()).isEqualTo("CRITICAL");
        assertThat(response.ambushQuestions().get(0).correctOptionId()).isEqualTo("a");
    }

    @Test
    void upsertFinalBossAcceptsObjectOptionsAndCorrectOptionIdAndUpdatesExisting() {
        UUID existingId = UUID.randomUUID();
        BossEncounter existing = bossEntity(existingId, null, BossType.FINAL_BOSS, "Old Boss", 200);

        when(courseRepository.findByIdAndEstablishmentId(courseId, establishmentId)).thenReturn(Optional.of(course));
        when(bossRepository.findByCourseIdAndBossType(courseId, BossType.FINAL_BOSS)).thenReturn(Optional.of(existing));
        when(bossRepository.save(any(BossEncounter.class))).thenAnswer(inv -> inv.getArgument(0));

        BossQuestionInput q = new BossQuestionInput(
                "q-final-1",
                "In CAP theorem, under a partition you choose between:",
                List.of(
                        Map.of("id", "optA", "text", "Consistency and Availability"),
                        Map.of("id", "optB", "text", "Latency and Bandwidth")
                ),
                "optA",
                null,
                "HARD",
                "CAP trades C against A when P occurs."
        );

        UpsertBossRequest req = new UpsertBossRequest(
                "Citadel Overlord",
                "Master of Distributed Systems",
                "citadel",
                "👑",
                300,
                80,
                600,
                0,
                250,
                List.of(q),
                List.of()
        );

        BossDetailResponse updated = service.upsertFinalBoss(instructor, courseId, req);

        assertThat(updated.id()).isEqualTo(existingId);
        assertThat(updated.bossType()).isEqualTo(BossType.FINAL_BOSS);
        assertThat(updated.moduleId()).isNull();
        assertThat(updated.maxHp()).isEqualTo(300);
        assertThat(updated.questions()).hasSize(1);
        assertThat(updated.questions().get(0).id()).isEqualTo("q-final-1");
        assertThat(updated.questions().get(0).correctOptionId()).isEqualTo("optA");
    }

    @Test
    void upsertChapterBossRejectsMalformedQuestion() {
        when(courseRepository.findByIdAndEstablishmentId(courseId, establishmentId)).thenReturn(Optional.of(course));
        when(moduleRepository.findByIdAndEstablishmentId(module1Id, establishmentId)).thenReturn(Optional.of(module1));
        when(bossRepository.findByModuleId(module1Id)).thenReturn(Optional.empty());

        BossQuestionInput badQuestion = new BossQuestionInput(
                null,
                "Broken question",
                List.of("Only one option", ""),
                null,
                0,
                null,
                null
        );
        UpsertBossRequest req = new UpsertBossRequest("Boss", null, null, null, null, null, null, null, null, List.of(badQuestion), null);

        assertThatThrownBy(() -> service.upsertChapterBoss(instructor, courseId, module1Id, req))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    void checkStrikeComputesNormalAndAmbushCombatDamageAndHeal() {
        UUID bossId = UUID.randomUUID();
        BossEncounter boss = bossEntity(bossId, module1Id, BossType.CHAPTER_BOSS, "Raft Sentinel", 120);
        List<StoredBossQuestion> normal = List.of(
                new StoredBossQuestion("q1", "Q1?", List.of(new BossQuestionOption("a", "Yes"), new BossQuestionOption("b", "No")), "a", "MEDIUM", null),
                new StoredBossQuestion("q2", "Q2?", List.of(new BossQuestionOption("a", "Yes"), new BossQuestionOption("b", "No")), "b", "MEDIUM", null),
                new StoredBossQuestion("q3", "Q3?", List.of(new BossQuestionOption("a", "Yes"), new BossQuestionOption("b", "No")), "a", "MEDIUM", null)
        );
        List<StoredBossQuestion> ambush = List.of(
                new StoredBossQuestion("a1", "Ambush?", List.of(new BossQuestionOption("a", "Crit"), new BossQuestionOption("b", "Miss")), "a", "CRITICAL", null)
        );
        boss.setQuestionsJson(objectMapper.writeValueAsString(normal));
        boss.setAmbushQuestionsJson(objectMapper.writeValueAsString(ambush));

        when(bossRepository.findByIdAndEstablishmentId(bossId, establishmentId)).thenReturn(Optional.of(boss));

        // baseHit = max(15, ceil(120 / 3)) = 40
        BossStrikeCheckResponse normalHit = service.checkStrike(learner, bossId, new BossStrikeCheckRequest("q1", "a", false));
        assertThat(normalHit.correct()).isTrue();
        assertThat(normalHit.bossDamage()).isEqualTo(40);
        assertThat(normalHit.playerDamage()).isZero();
        assertThat(normalHit.healAmount()).isZero();

        // When Heal Potion is ready (after 2 wrong answers), next right answer heals instead of damaging the boss
        BossStrikeCheckResponse potionHit = service.checkStrike(learner, bossId, new BossStrikeCheckRequest("q1", "a", false, true));
        assertThat(potionHit.correct()).isTrue();
        assertThat(potionHit.bossDamage()).isZero();
        assertThat(potionHit.playerDamage()).isZero();
        assertThat(potionHit.healAmount()).isEqualTo(BossAuthoringService.POTION_HEAL_AMOUNT);

        BossStrikeCheckResponse normalMiss = service.checkStrike(learner, bossId, new BossStrikeCheckRequest("q1", "b", false));
        assertThat(normalMiss.correct()).isFalse();
        assertThat(normalMiss.bossDamage()).isZero();
        assertThat(normalMiss.playerDamage()).isEqualTo(BossAuthoringService.NORMAL_PLAYER_DAMAGE);
        assertThat(normalMiss.healAmount()).isZero();

        BossStrikeCheckResponse ambushHit = service.checkStrike(learner, bossId, new BossStrikeCheckRequest("a1", "a", true));
        assertThat(ambushHit.correct()).isTrue();
        assertThat(ambushHit.bossDamage()).isEqualTo(80);
        assertThat(ambushHit.playerDamage()).isZero();
        assertThat(ambushHit.healAmount()).isZero();

        BossStrikeCheckResponse ambushMiss = service.checkStrike(learner, bossId, new BossStrikeCheckRequest("a1", "b", true));
        assertThat(ambushMiss.correct()).isFalse();
        assertThat(ambushMiss.bossDamage()).isZero();
        assertThat(ambushMiss.playerDamage()).isEqualTo(BossAuthoringService.AMBUSH_BASE_PLAYER_DAMAGE);
        assertThat(ambushMiss.healAmount()).isZero();
    }

    @Test
    void checkStrikeEnforcesMinimumBaseHitOf15AndRejectsUnknownQuestion() {
        UUID bossId = UUID.randomUUID();
        BossEncounter boss = bossEntity(bossId, module1Id, BossType.CHAPTER_BOSS, "Swarm Boss", 30);
        List<StoredBossQuestion> manyQuestions = List.of(
                new StoredBossQuestion("q1", "Q1?", List.of(new BossQuestionOption("a", "A"), new BossQuestionOption("b", "B")), "a", "EASY", null),
                new StoredBossQuestion("q2", "Q2?", List.of(new BossQuestionOption("a", "A"), new BossQuestionOption("b", "B")), "a", "EASY", null),
                new StoredBossQuestion("q3", "Q3?", List.of(new BossQuestionOption("a", "A"), new BossQuestionOption("b", "B")), "a", "EASY", null),
                new StoredBossQuestion("q4", "Q4?", List.of(new BossQuestionOption("a", "A"), new BossQuestionOption("b", "B")), "a", "EASY", null)
        );
        boss.setQuestionsJson(objectMapper.writeValueAsString(manyQuestions));
        when(bossRepository.findByIdAndEstablishmentId(bossId, establishmentId)).thenReturn(Optional.of(boss));

        // 30 / 4 = 7.5 -> clamped to minimum 15
        BossStrikeCheckResponse hit = service.checkStrike(learner, bossId, new BossStrikeCheckRequest("q1", "a", false));
        assertThat(hit.bossDamage()).isEqualTo(15);

        assertThatThrownBy(() -> service.checkStrike(learner, bossId, new BossStrikeCheckRequest("missing", "a", false)))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    private BossEncounter bossEntity(UUID id, UUID moduleId, BossType type, String title, int maxHp) {
        BossEncounter boss = new BossEncounter();
        ReflectionTestUtils.setField(boss, "id", id);
        boss.setEstablishmentId(establishmentId);
        boss.setCourseId(courseId);
        boss.setModuleId(moduleId);
        boss.setBossType(type);
        boss.setTitle(title);
        boss.setMaxHp(maxHp);
        boss.setQuestionsJson("[]");
        boss.setAmbushQuestionsJson("[]");
        return boss;
    }
}
