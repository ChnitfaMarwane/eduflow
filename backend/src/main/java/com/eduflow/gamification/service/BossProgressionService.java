package com.eduflow.gamification.service;

import com.eduflow.auth.domain.Role;
import com.eduflow.auth.security.AuthenticatedUser;
import com.eduflow.common.error.ApiException;
import com.eduflow.common.error.ResourceNotFoundException;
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
import com.eduflow.gamification.api.GamificationDtos.AdventureChapterNode;
import com.eduflow.gamification.api.GamificationDtos.AdventureLessonNode;
import com.eduflow.gamification.api.GamificationDtos.BossAnswerTurn;
import com.eduflow.gamification.api.GamificationDtos.BossBattleStartResponse;
import com.eduflow.gamification.api.GamificationDtos.BossBattleSubmitRequest;
import com.eduflow.gamification.api.GamificationDtos.BossBattleSubmitResponse;
import com.eduflow.gamification.api.GamificationDtos.BossQuestionFeedback;
import com.eduflow.gamification.api.GamificationDtos.BossQuestionView;
import com.eduflow.gamification.api.GamificationDtos.BossSummaryNode;
import com.eduflow.gamification.api.GamificationDtos.CourseAdventureMapResponse;
import com.eduflow.gamification.api.GamificationDtos.PlayerProfileResponse;
import com.eduflow.gamification.api.GamificationDtos.StoredBossQuestion;
import com.eduflow.gamification.domain.BossAttempt;
import com.eduflow.gamification.domain.BossEncounter;
import com.eduflow.gamification.domain.BossType;
import com.eduflow.gamification.event.ChapterBossDefeatedEvent;
import com.eduflow.gamification.event.FinalBossDefeatedEvent;
import com.eduflow.gamification.event.QuizSubmittedEvent;
import com.eduflow.gamification.repository.BossAttemptRepository;
import com.eduflow.gamification.repository.BossEncounterRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Chapter Boss & Fast-Track Progression Engine (Learning Mode — strictly separate from official exams).
 */
@Service
public class BossProgressionService {

    public static final double AMBUSH_TRIGGER_PROBABILITY = 0.15;
    public static final int AMBUSH_CRITICAL_BONUS_XP = 50;
    private static final TypeReference<List<StoredBossQuestion>> QUESTION_LIST_TYPE = new TypeReference<>() {
    };

    private final CourseRepository courseRepository;
    private final CourseModuleRepository moduleRepository;
    private final LessonRepository lessonRepository;
    private final LessonProgressRepository progressRepository;
    private final BossEncounterRepository bossRepository;
    private final BossAttemptRepository attemptRepository;
    private final CurriculumJsonCodec jsonCodec;
    private final ProgressService progressService;
    private final PlayerProfileService profileService;
    private final ApplicationEventPublisher eventPublisher;
    private final ObjectMapper objectMapper;
    private final Random random;

    @Autowired
    public BossProgressionService(
            CourseRepository courseRepository,
            CourseModuleRepository moduleRepository,
            LessonRepository lessonRepository,
            LessonProgressRepository progressRepository,
            BossEncounterRepository bossRepository,
            BossAttemptRepository attemptRepository,
            CurriculumJsonCodec jsonCodec,
            ProgressService progressService,
            PlayerProfileService profileService,
            ApplicationEventPublisher eventPublisher,
            ObjectMapper objectMapper
    ) {
        this(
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
                new Random()
        );
    }

    BossProgressionService(
            CourseRepository courseRepository,
            CourseModuleRepository moduleRepository,
            LessonRepository lessonRepository,
            LessonProgressRepository progressRepository,
            BossEncounterRepository bossRepository,
            BossAttemptRepository attemptRepository,
            CurriculumJsonCodec jsonCodec,
            ProgressService progressService,
            PlayerProfileService profileService,
            ApplicationEventPublisher eventPublisher,
            ObjectMapper objectMapper,
            Random random
    ) {
        this.courseRepository = courseRepository;
        this.moduleRepository = moduleRepository;
        this.lessonRepository = lessonRepository;
        this.progressRepository = progressRepository;
        this.bossRepository = bossRepository;
        this.attemptRepository = attemptRepository;
        this.jsonCodec = jsonCodec;
        this.progressService = progressService;
        this.profileService = profileService;
        this.eventPublisher = eventPublisher;
        this.objectMapper = objectMapper;
        this.random = random;
    }

    @Transactional(readOnly = true)
    public CourseAdventureMapResponse getCourseAdventureMap(AuthenticatedUser principal, UUID courseId) {
        Course course = courseRepository.findByIdAndEstablishmentId(courseId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Course", courseId));

        GamificationConfig cfg = jsonCodec.readGamificationConfig(course.getGamificationConfigJson());
        List<CourseModule> modules = moduleRepository.findAllByCourseIdOrderByOrderIndexAsc(course.getId());
        List<UUID> moduleIds = modules.stream().map(CourseModule::getId).toList();
        List<Lesson> allLessons = moduleIds.isEmpty() ? List.of() : lessonRepository.findAllByModuleIdInOrderByOrderIndexAsc(moduleIds);
        Map<UUID, List<Lesson>> lessonsByModule = allLessons.stream().collect(Collectors.groupingBy(Lesson::getModuleId));

        Map<UUID, LessonProgress> progressByLessonId = progressRepository
                .findAllByEstablishmentIdAndLearnerIdAndCourseStableKey(
                        principal.establishmentId(),
                        principal.userId(),
                        course.getStableKey()
                )
                .stream()
                .collect(Collectors.toMap(LessonProgress::getLessonId, Function.identity(), (a, b) -> a));

        List<BossEncounter> bosses = bossRepository.findAllByCourseIdAndEstablishmentId(course.getId(), principal.establishmentId());
        Map<UUID, BossEncounter> chapterBossByModule = bosses.stream()
                .filter(b -> b.getBossType() == BossType.CHAPTER_BOSS && b.getModuleId() != null)
                .collect(Collectors.toMap(BossEncounter::getModuleId, Function.identity(), (a, b) -> a));
        BossEncounter finalBossEntity = bosses.stream()
                .filter(b -> b.getBossType() == BossType.FINAL_BOSS)
                .findFirst()
                .orElse(null);

        List<BossAttempt> learnerAttempts = attemptRepository.findAllByLearnerIdAndCourseId(principal.userId(), course.getId());
        Map<UUID, Boolean> defeatedByBossId = new HashMap<>();
        Map<UUID, Double> bestScoreByBossId = new HashMap<>();
        for (BossAttempt att : learnerAttempts) {
            if (att.isVictory()) {
                defeatedByBossId.put(att.getBossId(), true);
            }
            bestScoreByBossId.merge(att.getBossId(), att.getScorePercentage(), Math::max);
        }

        List<AdventureChapterNode> chapterNodes = new ArrayList<>();
        boolean previousChapterBossCleared = true; // Chapter 1 always starts unlocked
        int totalChapterBosses = 0;
        int defeatedChapterBosses = 0;
        int totalLessons = 0;
        int completedLessons = 0;

        for (CourseModule mod : modules) {
            boolean chapterUnlocked = previousChapterBossCleared;
            List<Lesson> modLessons = lessonsByModule.getOrDefault(mod.getId(), List.of()).stream()
                    .sorted(Comparator.comparingInt(Lesson::getOrderIndex))
                    .toList();

            int modCompleted = 0;
            List<AdventureLessonNode> lessonNodes = new ArrayList<>();
            for (Lesson lesson : modLessons) {
                LessonProgress lp = progressByLessonId.get(lesson.getId());
                ProgressStatus st = lp != null ? lp.getStatus() : ProgressStatus.NOT_STARTED;
                CompletionSource src = lp != null && lp.getCompletionSource() != null
                        ? lp.getCompletionSource()
                        : CompletionSource.STANDARD;
                if (st == ProgressStatus.COMPLETED) {
                    modCompleted++;
                    completedLessons++;
                }
                totalLessons++;

                lessonNodes.add(new AdventureLessonNode(
                        lesson.getId(),
                        lesson.getStableKey(),
                        lesson.getTitle(),
                        lesson.getContentMarkdown(),
                        lesson.getLessonType(),
                        lesson.getEstimatedMinutes(),
                        lesson.getVideoDurationSeconds(),
                        jsonCodec.readTakeaways(lesson.getKeyTakeawaysJson()),
                        lesson.getOrderIndex(),
                        st,
                        src,
                        lp != null ? lp.getCumulativeActiveSeconds() : 0,
                        lp != null ? lp.getVideoResumePositionSeconds() : 0,
                        lp != null ? lp.getScorePercentage() : null,
                        lp != null ? lp.getCompletedAt() : null
                ));
            }

            BossEncounter modBoss = chapterBossByModule.get(mod.getId());
            BossSummaryNode bossSummary = null;
            boolean modBossDefeated = false;
            if (modBoss != null) {
                totalChapterBosses++;
                modBossDefeated = Boolean.TRUE.equals(defeatedByBossId.get(modBoss.getId()));
                if (modBossDefeated) {
                    defeatedChapterBosses++;
                }
                int remainingUncompleted = Math.max(0, modLessons.size() - modCompleted);
                bossSummary = toBossSummary(
                        modBoss,
                        chapterUnlocked,
                        modBossDefeated,
                        bestScoreByBossId.get(modBoss.getId()),
                        remainingUncompleted
                );
                // Chapter N+1 stays strictly locked until Boss N is defeated
                previousChapterBossCleared = modBossDefeated;
            }

            chapterNodes.add(new AdventureChapterNode(
                    mod.getId(),
                    mod.getStableKey(),
                    mod.getTitle(),
                    mod.getDescription(),
                    mod.getOrderIndex(),
                    chapterUnlocked,
                    modBossDefeated,
                    modCompleted,
                    modLessons.size(),
                    lessonNodes,
                    bossSummary
            ));
        }

        BossSummaryNode finalBossSummary = null;
        if (finalBossEntity != null) {
            boolean finalUnlocked = totalChapterBosses == 0 || defeatedChapterBosses >= totalChapterBosses;
            boolean finalDefeated = Boolean.TRUE.equals(defeatedByBossId.get(finalBossEntity.getId()));
            finalBossSummary = toBossSummary(
                    finalBossEntity,
                    finalUnlocked,
                    finalDefeated,
                    bestScoreByBossId.get(finalBossEntity.getId()),
                    0
            );
        }

        double progressPct = totalLessons == 0 ? 0.0 : Math.round((completedLessons * 1000.0) / totalLessons) / 10.0;

        return new CourseAdventureMapResponse(
                course.getId(),
                course.getCode(),
                course.getTitle(),
                course.getDescription(),
                course.getLanguage(),
                cfg.enabled(),
                cfg.enabled() && cfg.ambushQuestionsEnabled(),
                modules.size(),
                defeatedChapterBosses,
                totalLessons,
                completedLessons,
                progressPct,
                chapterNodes,
                finalBossSummary
        );
    }

    @Transactional(readOnly = true)
    public BossBattleStartResponse startBossBattle(AuthenticatedUser principal, UUID bossId, Boolean forceAmbush) {
        BossEncounter boss = bossRepository.findByIdAndEstablishmentId(bossId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("BossEncounter", bossId));

        CourseAdventureMapResponse map = getCourseAdventureMap(principal, boss.getCourseId());
        BossSummaryNode summary = findBossSummary(map, bossId);
        if (summary == null || !summary.unlocked()) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "BOSS_LOCKED",
                    "Defeat the previous Chapter Boss to unlock this encounter."
            );
        }

        List<StoredBossQuestion> storedQuestions = readQuestions(boss.getQuestionsJson());
        List<StoredBossQuestion> mutable = new ArrayList<>(storedQuestions);
        Collections.shuffle(mutable, random);

        List<BossQuestionView> questionViews = mutable.stream()
                .map(q -> new BossQuestionView(q.id(), q.prompt(), q.options(), q.difficulty(), false))
                .toList();

        // 15% random Ambush / Critical Hit question — ONLY in learning bosses when enabled, NEVER in official exams
        List<StoredBossQuestion> ambushPool = readQuestions(boss.getAmbushQuestionsJson());
        boolean triggerAmbush = map.ambushEnabled()
                && !ambushPool.isEmpty()
                && (Boolean.TRUE.equals(forceAmbush) || (!Boolean.FALSE.equals(forceAmbush) && random.nextDouble() < AMBUSH_TRIGGER_PROBABILITY));

        BossQuestionView ambushQuestion = null;
        if (triggerAmbush) {
            StoredBossQuestion picked = ambushPool.get(random.nextInt(ambushPool.size()));
            ambushQuestion = new BossQuestionView(picked.id(), picked.prompt(), picked.options(), "CRITICAL", true);
        }

        return new BossBattleStartResponse(
                boss.getId(),
                boss.getBossType(),
                boss.getCourseId(),
                boss.getModuleId(),
                boss.getTitle(),
                boss.getSubtitle(),
                boss.getThemeKey(),
                boss.getAvatarEmoji(),
                boss.getMaxHp(),
                boss.getPassThresholdPct(),
                boss.getXpReward(),
                boss.getFastTrackBonusXp(),
                boss.getCoinsReward(),
                summary.remainingUncompletedLessons(),
                triggerAmbush,
                questionViews,
                ambushQuestion
        );
    }

    @Transactional
    public BossBattleSubmitResponse submitBossBattle(
            AuthenticatedUser principal,
            UUID bossId,
            BossBattleSubmitRequest request
    ) {
        BossEncounter boss = bossRepository.findByIdAndEstablishmentId(bossId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("BossEncounter", bossId));
        Course course = courseRepository.findByIdAndEstablishmentId(boss.getCourseId(), principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Course", boss.getCourseId()));

        CourseAdventureMapResponse beforeMap = getCourseAdventureMap(principal, boss.getCourseId());
        BossSummaryNode summary = findBossSummary(beforeMap, bossId);
        if (summary == null || !summary.unlocked()) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "BOSS_LOCKED",
                    "Defeat the previous Chapter Boss before submitting this encounter."
            );
        }

        List<StoredBossQuestion> questions = readQuestions(boss.getQuestionsJson());
        List<StoredBossQuestion> ambushPool = readQuestions(boss.getAmbushQuestionsJson());
        Map<String, String> submittedAnswers = request.answers() != null ? request.answers() : Map.of();

        int correctCount = 0;
        int totalQuestions;
        double scorePct;
        boolean victory;
        boolean ambushTriggered = false;
        boolean ambushCorrect = false;
        List<BossQuestionFeedback> feedback = new ArrayList<>();

        if (request.answerHistory() != null && !request.answerHistory().isEmpty()) {
            // Deterministic real-time HP combat replay (authoritative server-side verification)
            Map<String, StoredBossQuestion> normalById = questions.stream()
                    .filter(q -> q.id() != null)
                    .collect(Collectors.toMap(StoredBossQuestion::id, Function.identity(), (a, b) -> a));
            Map<String, StoredBossQuestion> ambushById = ambushPool.stream()
                    .filter(q -> q.id() != null)
                    .collect(Collectors.toMap(StoredBossQuestion::id, Function.identity(), (a, b) -> a));

            int heroHp = 100;
            int bossHp = boss.getMaxHp();
            int wrongSincePotion = 0;
            boolean potionReady = false;
            int hitsRequired = Math.min(BossAuthoringService.HITS_TO_DEFEAT, Math.max(1, questions.size()));
            int baseHit = Math.max(BossAuthoringService.MIN_BASE_HIT, (int) Math.ceil((double) boss.getMaxHp() / hitsRequired));
            int answeredCount = 0;

            for (BossAnswerTurn turn : request.answerHistory()) {
                if (turn == null || turn.questionId() == null) {
                    continue;
                }
                StoredBossQuestion q = turn.ambush()
                        ? ambushById.get(turn.questionId())
                        : normalById.get(turn.questionId());
                if (q == null) {
                    continue;
                }

                boolean isCorrect = q.correctOptionId() != null
                        && turn.optionId() != null
                        && q.correctOptionId().trim().equalsIgnoreCase(turn.optionId().trim());

                answeredCount++;
                if (isCorrect) {
                    correctCount++;
                }
                if (turn.ambush()) {
                    ambushTriggered = true;
                    if (isCorrect) {
                        ambushCorrect = true;
                    }
                }
                feedback.add(new BossQuestionFeedback(q.id(), isCorrect, q.correctOptionId(), q.explanation()));

                if (isCorrect) {
                    if (potionReady) {
                        // Next right answer after 2 misses grants a Healing Potion instead of damaging the boss
                        heroHp = Math.min(100, heroHp + BossAuthoringService.POTION_HEAL_AMOUNT);
                        potionReady = false;
                        wrongSincePotion = 0;
                    } else {
                        int dmg = turn.ambush() ? baseHit * 2 : baseHit;
                        bossHp = Math.max(0, bossHp - dmg);
                    }
                } else {
                    int pDmg = turn.ambush()
                            ? BossAuthoringService.AMBUSH_BASE_PLAYER_DAMAGE
                            : BossAuthoringService.NORMAL_PLAYER_DAMAGE;
                    heroHp = Math.max(0, heroHp - pDmg);
                    wrongSincePotion++;
                    if (wrongSincePotion >= 2) {
                        potionReady = true;
                    }
                }

                if (bossHp <= 0 || heroHp <= 0) {
                    break;
                }
            }

            totalQuestions = Math.max(1, answeredCount);
            scorePct = Math.round((correctCount * 1000.0) / totalQuestions) / 10.0;
            victory = bossHp <= 0 || (heroHp > 0 && scorePct >= boss.getPassThresholdPct());
        } else {
            for (StoredBossQuestion q : questions) {
                String chosen = submittedAnswers.get(q.id());
                boolean isCorrect = q.correctOptionId() != null && q.correctOptionId().equalsIgnoreCase(chosen != null ? chosen.trim() : "");
                if (isCorrect) {
                    correctCount++;
                }
                feedback.add(new BossQuestionFeedback(q.id(), isCorrect, q.correctOptionId(), q.explanation()));
            }

            totalQuestions = Math.max(1, questions.size());
            scorePct = Math.round((correctCount * 1000.0) / totalQuestions) / 10.0;
            victory = scorePct >= boss.getPassThresholdPct();

            // Grade optional Ambush Critical Hit question
            ambushTriggered = request.ambushQuestionId() != null && !request.ambushQuestionId().isBlank();
            if (ambushTriggered) {
                StoredBossQuestion ambushQ = ambushPool.stream()
                        .filter(q -> q.id().equals(request.ambushQuestionId()))
                        .findFirst()
                        .orElse(null);
                if (ambushQ != null) {
                    String chosen = request.ambushSelectedOptionId();
                    ambushCorrect = ambushQ.correctOptionId() != null
                            && ambushQ.correctOptionId().equalsIgnoreCase(chosen != null ? chosen.trim() : "");
                    feedback.add(new BossQuestionFeedback(ambushQ.id(), ambushCorrect, ambushQ.correctOptionId(), ambushQ.explanation()));
                }
            }
        }

        List<UUID> autoCompletedLessonIds = new ArrayList<>();
        boolean fastTrackSkip = false;
        UUID unlockedNextModuleId = null;
        String unlockedNextModuleTitle = null;
        boolean unlockedFinalBoss = false;
        int xpAwarded = 0;
        int coinsAwarded = 0;

        GamificationConfig cfg = jsonCodec.readGamificationConfig(course.getGamificationConfigJson());
        boolean alreadyDefeatedBefore = summary.defeated();

        if (victory) {
            // 1. Auto-complete all remaining uncompleted lessons in this chapter (tagged COMPLETED_BY_BOSS_SKIP)
            if (boss.getBossType() == BossType.CHAPTER_BOSS && boss.getModuleId() != null) {
                List<Lesson> moduleLessons = lessonRepository.findAllByModuleIdOrderByOrderIndexAsc(boss.getModuleId());
                for (Lesson lesson : moduleLessons) {
                    LessonProgress lp = progressRepository.findByLearnerIdAndLessonId(principal.userId(), lesson.getId())
                            .orElseGet(() -> {
                                LessonProgress fresh = new LessonProgress();
                                fresh.setEstablishmentId(principal.establishmentId());
                                fresh.setLearnerId(principal.userId());
                                fresh.setLessonId(lesson.getId());
                                fresh.setLessonStableKey(lesson.getStableKey());
                                fresh.setCourseStableKey(course.getStableKey());
                                return fresh;
                            });
                    if (lp.getStatus() != ProgressStatus.COMPLETED) {
                        lp.setStatus(ProgressStatus.COMPLETED);
                        lp.setCompletionSource(CompletionSource.COMPLETED_BY_BOSS_SKIP);
                        lp.setScorePercentage(lp.getScorePercentage() == null ? scorePct : Math.max(lp.getScorePercentage(), scorePct));
                        lp.setCompletedAt(Instant.now());
                        progressRepository.save(lp);
                        autoCompletedLessonIds.add(lesson.getId());
                    }
                }
                fastTrackSkip = !autoCompletedLessonIds.isEmpty();

                // Identify newly unlocked next chapter
                List<CourseModule> modules = moduleRepository.findAllByCourseIdOrderByOrderIndexAsc(course.getId());
                for (int i = 0; i < modules.size(); i++) {
                    if (modules.get(i).getId().equals(boss.getModuleId()) && i + 1 < modules.size()) {
                        CourseModule nextMod = modules.get(i + 1);
                        unlockedNextModuleId = nextMod.getId();
                        unlockedNextModuleTitle = nextMod.getTitle();
                        break;
                    }
                }
            }

            // Refresh enrollment completion if all course lessons are now complete
            progressService.refreshCourseEnrollmentCompletion(principal.establishmentId(), principal.userId(), course);

            // Compute XP & coins (respecting course gamificationConfig; strictly LEARNER only)
            if (principal.role() == Role.LEARNER && cfg.enabled() && cfg.xpEnabled()) {
                int baseXp = alreadyDefeatedBefore ? Math.max(30, boss.getXpReward() / 3) : boss.getXpReward();
                int fastTrackXp = (!alreadyDefeatedBefore && fastTrackSkip) ? boss.getFastTrackBonusXp() : 0;
                int ambushXp = ambushCorrect ? AMBUSH_CRITICAL_BONUS_XP : 0;
                xpAwarded = baseXp + fastTrackXp + ambushXp;
                coinsAwarded = alreadyDefeatedBefore ? Math.max(10, boss.getCoinsReward() / 3) : boss.getCoinsReward();

                profileService.awardCourseRewards(
                        principal.establishmentId(),
                        principal.userId(),
                        course.getId(),
                        xpAwarded,
                        coinsAwarded,
                        null
                );
            }
        }

        // Persist BossAttempt
        BossAttempt attempt = new BossAttempt();
        attempt.setEstablishmentId(principal.establishmentId());
        attempt.setLearnerId(principal.userId());
        attempt.setBossId(boss.getId());
        attempt.setCourseId(boss.getCourseId());
        attempt.setModuleId(boss.getModuleId());
        attempt.setScorePercentage(scorePct);
        attempt.setCorrectCount(correctCount);
        attempt.setTotalQuestions(totalQuestions);
        attempt.setVictory(victory);
        attempt.setFastTrackSkip(fastTrackSkip);
        attempt.setSkippedLessonsCount(autoCompletedLessonIds.size());
        attempt.setAmbushTriggered(ambushTriggered);
        attempt.setAmbushCorrect(ambushCorrect);
        attempt.setXpAwarded(xpAwarded);
        attempt.setCoinsAwarded(coinsAwarded);
        attempt.setCompletedAt(Instant.now());
        attempt = attemptRepository.save(attempt);

        if (victory) {
            // Check if Final Boss is now unlocked
            CourseAdventureMapResponse afterMap = getCourseAdventureMap(principal, boss.getCourseId());
            if (afterMap.finalBoss() != null
                    && afterMap.finalBoss().unlocked()
                    && (beforeMap.finalBoss() == null || !beforeMap.finalBoss().unlocked())) {
                unlockedFinalBoss = true;
            }

            if (boss.getBossType() == BossType.CHAPTER_BOSS) {
                eventPublisher.publishEvent(new ChapterBossDefeatedEvent(
                        principal.establishmentId(),
                        principal.userId(),
                        boss.getCourseId(),
                        boss.getModuleId(),
                        boss.getId(),
                        scorePct,
                        fastTrackSkip,
                        autoCompletedLessonIds.size(),
                        ambushCorrect
                ));
            } else {
                eventPublisher.publishEvent(new FinalBossDefeatedEvent(
                        principal.establishmentId(),
                        principal.userId(),
                        boss.getCourseId(),
                        boss.getId(),
                        scorePct,
                        ambushCorrect
                ));
            }
        }

        eventPublisher.publishEvent(new QuizSubmittedEvent(
                principal.establishmentId(),
                principal.userId(),
                boss.getCourseId(),
                boss.getBossType().name() + ":" + boss.getId(),
                scorePct,
                victory,
                true,
                totalQuestions + (ambushTriggered ? 1 : 0)
        ));

        PlayerProfileResponse updatedProfile = profileService.getProfileResponse(principal);

        return new BossBattleSubmitResponse(
                attempt.getId(),
                boss.getId(),
                boss.getBossType(),
                victory,
                scorePct,
                correctCount,
                totalQuestions,
                boss.getPassThresholdPct(),
                fastTrackSkip,
                autoCompletedLessonIds.size(),
                autoCompletedLessonIds,
                unlockedNextModuleId,
                unlockedNextModuleTitle,
                unlockedFinalBoss,
                ambushTriggered,
                ambushCorrect,
                xpAwarded,
                coinsAwarded,
                feedback,
                updatedProfile
        );
    }

    private BossSummaryNode toBossSummary(
            BossEncounter boss,
            boolean unlocked,
            boolean defeated,
            Double bestScorePct,
            int remainingUncompletedLessons
    ) {
        return new BossSummaryNode(
                boss.getId(),
                boss.getBossType(),
                boss.getModuleId(),
                boss.getTitle(),
                boss.getSubtitle(),
                boss.getThemeKey(),
                boss.getAvatarEmoji(),
                boss.getMaxHp(),
                boss.getPassThresholdPct(),
                boss.getXpReward(),
                boss.getFastTrackBonusXp(),
                boss.getCoinsReward(),
                readQuestions(boss.getQuestionsJson()).size(),
                unlocked,
                defeated,
                bestScorePct,
                remainingUncompletedLessons
        );
    }

    private BossSummaryNode findBossSummary(CourseAdventureMapResponse map, UUID bossId) {
        for (AdventureChapterNode ch : map.chapters()) {
            if (ch.chapterBoss() != null && ch.chapterBoss().bossId().equals(bossId)) {
                return ch.chapterBoss();
            }
        }
        if (map.finalBoss() != null && map.finalBoss().bossId().equals(bossId)) {
            return map.finalBoss();
        }
        return null;
    }

    public List<StoredBossQuestion> readQuestions(String json) {
        if (json == null || json.isBlank()) {
            return List.of();
        }
        try {
            return objectMapper.readValue(json, QUESTION_LIST_TYPE);
        } catch (Exception ignored) {
            return List.of();
        }
    }
}
