package com.eduflow.gamification.service;

import com.eduflow.auth.domain.Role;
import com.eduflow.auth.security.AuthenticatedUser;
import com.eduflow.common.error.ApiException;
import com.eduflow.curriculum.domain.CompletionSource;
import com.eduflow.curriculum.domain.Course;
import com.eduflow.curriculum.domain.CourseModule;
import com.eduflow.curriculum.domain.GamificationConfig;
import com.eduflow.curriculum.domain.Lesson;
import com.eduflow.curriculum.domain.LessonProgress;
import com.eduflow.curriculum.domain.ProgressStatus;
import com.eduflow.curriculum.repository.CourseModuleRepository;
import com.eduflow.curriculum.repository.CourseRepository;
import com.eduflow.curriculum.repository.LessonProgressRepository;
import com.eduflow.curriculum.repository.LessonRepository;
import com.eduflow.curriculum.service.CurriculumJsonCodec;
import com.eduflow.curriculum.service.ProgressService;
import com.eduflow.gamification.api.GamificationDtos.BossBattleSubmitRequest;
import com.eduflow.gamification.api.GamificationDtos.BossBattleSubmitResponse;
import com.eduflow.gamification.api.GamificationDtos.BossQuestionOption;
import com.eduflow.gamification.api.GamificationDtos.CourseAdventureMapResponse;
import com.eduflow.gamification.api.GamificationDtos.PlayerProfileResponse;
import com.eduflow.gamification.api.GamificationDtos.StoredBossQuestion;
import com.eduflow.gamification.domain.BossAttempt;
import com.eduflow.gamification.domain.BossEncounter;
import com.eduflow.gamification.domain.BossType;
import com.eduflow.gamification.domain.RankTier;
import com.eduflow.gamification.domain.UiSkin;
import com.eduflow.gamification.event.ChapterBossDefeatedEvent;
import com.eduflow.gamification.repository.BossAttemptRepository;
import com.eduflow.gamification.repository.BossEncounterRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.test.util.ReflectionTestUtils;
import tools.jackson.databind.ObjectMapper;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Random;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BossProgressionServiceTest {

    @Mock
    private CourseRepository courseRepository;
    @Mock
    private CourseModuleRepository moduleRepository;
    @Mock
    private LessonRepository lessonRepository;
    @Mock
    private LessonProgressRepository progressRepository;
    @Mock
    private BossEncounterRepository bossRepository;
    @Mock
    private BossAttemptRepository attemptRepository;
    @Mock
    private ProgressService progressService;
    @Mock
    private PlayerProfileService profileService;
    @Mock
    private ApplicationEventPublisher eventPublisher;

    private ObjectMapper objectMapper;
    private CurriculumJsonCodec jsonCodec;
    private BossProgressionService service;

    private UUID estId;
    private UUID learnerId;
    private UUID courseId;
    private UUID mod1Id;
    private UUID mod2Id;
    private UUID boss1Id;
    private UUID boss2Id;
    private AuthenticatedUser principal;

    @BeforeEach
    void setUp() {
        objectMapper = new ObjectMapper();
        jsonCodec = new CurriculumJsonCodec(objectMapper);
        service = new BossProgressionService(
                courseRepository,
                moduleRepository,
                lessonRepository,
                progressRepository,
                bossRepository,
                attemptRepository,
                jsonCodec,
                progressService,
                profileService,
                eventPublisher,
                objectMapper,
                new Random(42L)
        );
        estId = UUID.randomUUID();
        learnerId = UUID.randomUUID();
        courseId = UUID.randomUUID();
        mod1Id = UUID.randomUUID();
        mod2Id = UUID.randomUUID();
        boss1Id = UUID.randomUUID();
        boss2Id = UUID.randomUUID();
        principal = new AuthenticatedUser(learnerId, estId, "learner@eduflow.dev", "Amine Benali", Role.LEARNER);
    }

    @Test
    void chapter1StartsUnlockedAndChapter2StaysLockedUntilBoss1Defeated() {
        Course course = buildCourse(GamificationConfig.fullGame());
        CourseModule mod1 = buildModule(mod1Id, "CH1", "Chapter 1", 1);
        CourseModule mod2 = buildModule(mod2Id, "CH2", "Chapter 2", 2);
        BossEncounter boss1 = buildBoss(boss1Id, mod1Id, BossType.CHAPTER_BOSS, "Boss 1");
        BossEncounter boss2 = buildBoss(boss2Id, mod2Id, BossType.CHAPTER_BOSS, "Boss 2");

        when(courseRepository.findByIdAndEstablishmentId(courseId, estId)).thenReturn(Optional.of(course));
        when(moduleRepository.findAllByCourseIdOrderByOrderIndexAsc(courseId)).thenReturn(List.of(mod1, mod2));
        when(lessonRepository.findAllByModuleIdInOrderByOrderIndexAsc(List.of(mod1Id, mod2Id))).thenReturn(List.of());
        when(progressRepository.findAllByEstablishmentIdAndLearnerIdAndCourseStableKey(estId, learnerId, "PLSQL101"))
                .thenReturn(List.of());
        when(bossRepository.findAllByCourseIdAndEstablishmentId(courseId, estId)).thenReturn(List.of(boss1, boss2));
        when(attemptRepository.findAllByLearnerIdAndCourseId(learnerId, courseId)).thenReturn(List.of());

        CourseAdventureMapResponse map = service.getCourseAdventureMap(principal, courseId);
        assertThat(map.chapters()).hasSize(2);
        assertThat(map.chapters().get(0).unlocked()).isTrue();
        assertThat(map.chapters().get(1).unlocked()).isFalse();
        assertThat(map.chapters().get(1).chapterBoss().unlocked()).isFalse();

        // Attempting to start locked Chapter 2 boss throws FORBIDDEN
        when(bossRepository.findByIdAndEstablishmentId(boss2Id, estId)).thenReturn(Optional.of(boss2));
        assertThatThrownBy(() -> service.startBossBattle(principal, boss2Id, false))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Defeat the previous Chapter Boss");
    }

    @Test
    void bossVictoryAutoCompletesRemainingLessonsWithBossSkipTagAndUnlocksNextChapter() {
        Course course = buildCourse(GamificationConfig.fullGame());
        CourseModule mod1 = buildModule(mod1Id, "CH1", "Chapter 1", 1);
        CourseModule mod2 = buildModule(mod2Id, "CH2", "Chapter 2", 2);
        Lesson l1 = buildLesson(mod1Id, "L1", 1);
        Lesson l2 = buildLesson(mod1Id, "L2", 2);
        BossEncounter boss1 = buildBoss(boss1Id, mod1Id, BossType.CHAPTER_BOSS, "Boss 1");
        BossEncounter boss2 = buildBoss(boss2Id, mod2Id, BossType.CHAPTER_BOSS, "Boss 2");

        when(bossRepository.findByIdAndEstablishmentId(boss1Id, estId)).thenReturn(Optional.of(boss1));
        when(courseRepository.findByIdAndEstablishmentId(courseId, estId)).thenReturn(Optional.of(course));
        when(moduleRepository.findAllByCourseIdOrderByOrderIndexAsc(courseId)).thenReturn(List.of(mod1, mod2));
        when(lessonRepository.findAllByModuleIdInOrderByOrderIndexAsc(List.of(mod1Id, mod2Id))).thenReturn(List.of(l1, l2));
        when(lessonRepository.findAllByModuleIdOrderByOrderIndexAsc(mod1Id)).thenReturn(List.of(l1, l2));
        when(progressRepository.findAllByEstablishmentIdAndLearnerIdAndCourseStableKey(estId, learnerId, "PLSQL101"))
                .thenReturn(List.of());
        when(progressRepository.findByLearnerIdAndLessonId(eq(learnerId), any())).thenReturn(Optional.empty());
        when(bossRepository.findAllByCourseIdAndEstablishmentId(courseId, estId)).thenReturn(List.of(boss1, boss2));
        when(attemptRepository.findAllByLearnerIdAndCourseId(learnerId, courseId)).thenReturn(List.of());
        when(attemptRepository.save(any(BossAttempt.class))).thenAnswer(inv -> {
            BossAttempt a = inv.getArgument(0);
            ReflectionTestUtils.setField(a, "id", UUID.randomUUID());
            return a;
        });
        when(profileService.getProfileResponse(principal)).thenReturn(
                new PlayerProfileResponse(learnerId, "Amine Benali", UiSkin.GAME, 225, 1, 0, 250, RankTier.BRONZE, "explorer-1", 50, List.of(), 1, 1, 1, 1)
        );

        List<LessonProgress> savedProgress = new ArrayList<>();
        when(progressRepository.save(any(LessonProgress.class))).thenAnswer(inv -> {
            LessonProgress lp = inv.getArgument(0);
            savedProgress.add(lp);
            return lp;
        });

        BossBattleSubmitResponse resp = service.submitBossBattle(
                principal,
                boss1Id,
                new BossBattleSubmitRequest(Map.of("q1", "a", "q2", "a"), null, null)
        );

        assertThat(resp.victory()).isTrue();
        assertThat(resp.scorePercentage()).isEqualTo(100.0);
        assertThat(resp.fastTrackSkip()).isTrue();
        assertThat(resp.skippedLessonsCount()).isEqualTo(2);
        assertThat(resp.unlockedNextModuleId()).isEqualTo(mod2Id);
        assertThat(resp.xpAwarded()).isEqualTo(225); // 150 base + 75 fast-track bonus

        assertThat(savedProgress).hasSize(2);
        assertThat(savedProgress).allSatisfy(lp -> {
            assertThat(lp.getStatus()).isEqualTo(ProgressStatus.COMPLETED);
            assertThat(lp.getCompletionSource()).isEqualTo(CompletionSource.COMPLETED_BY_BOSS_SKIP);
        });

        ArgumentCaptor<Object> eventCaptor = ArgumentCaptor.forClass(Object.class);
        verify(eventPublisher, org.mockito.Mockito.atLeastOnce()).publishEvent(eventCaptor.capture());
        assertThat(eventCaptor.getAllValues()).anyMatch(e -> e instanceof ChapterBossDefeatedEvent);
    }

    @Test
    void simpleAcademicCourseStillUnlocksNextChapterWithoutAwardingXp() {
        Course course = buildCourse(GamificationConfig.simpleAcademic());
        CourseModule mod1 = buildModule(mod1Id, "CH1", "Chapter 1", 1);
        CourseModule mod2 = buildModule(mod2Id, "CH2", "Chapter 2", 2);
        BossEncounter boss1 = buildBoss(boss1Id, mod1Id, BossType.CHAPTER_BOSS, "Mastery Check 1");

        when(bossRepository.findByIdAndEstablishmentId(boss1Id, estId)).thenReturn(Optional.of(boss1));
        when(courseRepository.findByIdAndEstablishmentId(courseId, estId)).thenReturn(Optional.of(course));
        when(moduleRepository.findAllByCourseIdOrderByOrderIndexAsc(courseId)).thenReturn(List.of(mod1, mod2));
        when(lessonRepository.findAllByModuleIdInOrderByOrderIndexAsc(List.of(mod1Id, mod2Id))).thenReturn(List.of());
        when(lessonRepository.findAllByModuleIdOrderByOrderIndexAsc(mod1Id)).thenReturn(List.of());
        when(progressRepository.findAllByEstablishmentIdAndLearnerIdAndCourseStableKey(estId, learnerId, "PLSQL101"))
                .thenReturn(List.of());
        when(bossRepository.findAllByCourseIdAndEstablishmentId(courseId, estId)).thenReturn(List.of(boss1));
        when(attemptRepository.findAllByLearnerIdAndCourseId(learnerId, courseId)).thenReturn(List.of());
        when(attemptRepository.save(any(BossAttempt.class))).thenAnswer(inv -> inv.getArgument(0));
        when(profileService.getProfileResponse(principal)).thenReturn(
                new PlayerProfileResponse(learnerId, "Amine Benali", UiSkin.CLASSIC, 0, 1, 0, 250, RankTier.BRONZE, "explorer-1", 0, List.of(), 1, 0, 0, 1)
        );

        BossBattleSubmitResponse resp = service.submitBossBattle(
                principal,
                boss1Id,
                new BossBattleSubmitRequest(Map.of("q1", "a", "q2", "a"), null, null)
        );

        assertThat(resp.victory()).isTrue();
        assertThat(resp.unlockedNextModuleId()).isEqualTo(mod2Id);
        assertThat(resp.xpAwarded()).isZero();
        verify(profileService, never()).awardCourseRewards(any(), any(), any(), eq(150), any(Integer.class), any());
    }

    private Course buildCourse(GamificationConfig cfg) {
        Course c = new Course();
        ReflectionTestUtils.setField(c, "id", courseId);
        c.setEstablishmentId(estId);
        c.setStableKey("PLSQL101");
        c.setCode("PLSQL-101");
        c.setTitle("PL/SQL Mastery");
        c.setLanguage("en");
        c.setGamificationConfigJson(jsonCodec.writeGamificationConfig(cfg));
        return c;
    }

    private CourseModule buildModule(UUID id, String key, String title, int order) {
        CourseModule m = new CourseModule();
        ReflectionTestUtils.setField(m, "id", id);
        m.setEstablishmentId(estId);
        m.setCourseId(courseId);
        m.setStableKey(key);
        m.setTitle(title);
        m.setOrderIndex(order);
        return m;
    }

    private Lesson buildLesson(UUID modId, String key, int order) {
        Lesson l = new Lesson();
        ReflectionTestUtils.setField(l, "id", UUID.randomUUID());
        l.setEstablishmentId(estId);
        l.setModuleId(modId);
        l.setStableKey(key);
        l.setTitle("Lesson " + order);
        l.setOrderIndex(order);
        l.setKeyTakeawaysJson("[]");
        return l;
    }

    private BossEncounter buildBoss(UUID id, UUID modId, BossType type, String title) {
        BossEncounter b = new BossEncounter();
        ReflectionTestUtils.setField(b, "id", id);
        b.setEstablishmentId(estId);
        b.setCourseId(courseId);
        b.setModuleId(modId);
        b.setBossType(type);
        b.setTitle(title);
        b.setPassThresholdPct(70);
        b.setXpReward(150);
        b.setFastTrackBonusXp(75);
        b.setCoinsReward(50);
        b.setQuestionsJson(objectMapper.writeValueAsString(List.of(
                new StoredBossQuestion("q1", "Q1?", List.of(new BossQuestionOption("a", "Yes"), new BossQuestionOption("b", "No")), "a", "EASY", "Exp 1"),
                new StoredBossQuestion("q2", "Q2?", List.of(new BossQuestionOption("a", "Yes"), new BossQuestionOption("b", "No")), "a", "EASY", "Exp 2")
        )));
        b.setAmbushQuestionsJson("[]");
        return b;
    }
}
