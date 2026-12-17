package com.eduflow.gamification.service;

import com.eduflow.auth.domain.Role;
import com.eduflow.auth.domain.User;
import com.eduflow.auth.repository.UserRepository;
import com.eduflow.auth.security.AuthenticatedUser;
import com.eduflow.common.error.ApiException;
import com.eduflow.common.error.ResourceNotFoundException;
import com.eduflow.curriculum.domain.Course;
import com.eduflow.curriculum.domain.CourseModule;
import com.eduflow.curriculum.domain.GamificationConfig;
import com.eduflow.curriculum.domain.Lesson;
import com.eduflow.curriculum.domain.LessonProgress;
import com.eduflow.curriculum.domain.ProgressStatus;
import com.eduflow.curriculum.repository.CourseModuleRepository;
import com.eduflow.curriculum.repository.CourseRepository;
import com.eduflow.curriculum.repository.EnrollmentRepository;
import com.eduflow.curriculum.repository.LessonProgressRepository;
import com.eduflow.curriculum.repository.LessonRepository;
import com.eduflow.curriculum.service.CurriculumJsonCodec;
import com.eduflow.gamification.api.GamificationDtos.DailyCycleRewardItem;
import com.eduflow.gamification.api.GamificationDtos.DailyQuestResponse;
import com.eduflow.gamification.api.GamificationDtos.HeartbeatRequest;
import com.eduflow.gamification.api.GamificationDtos.HeartbeatResponse;
import com.eduflow.gamification.api.GamificationDtos.PlayerProfileResponse;
import com.eduflow.gamification.api.GamificationDtos.QuickRecapAnswerRequest;
import com.eduflow.gamification.api.GamificationDtos.QuickRecapAnswerResponse;
import com.eduflow.gamification.api.GamificationDtos.QuickRecapOption;
import com.eduflow.gamification.api.GamificationDtos.QuickRecapResponse;
import com.eduflow.gamification.api.GamificationDtos.RewardClaimResponse;
import com.eduflow.gamification.api.GamificationDtos.RewardsStatusResponse;
import com.eduflow.gamification.domain.ActiveLearningDaily;
import com.eduflow.gamification.domain.DailyQuest;
import com.eduflow.gamification.domain.PlayerProfile;
import com.eduflow.gamification.domain.QuestType;
import com.eduflow.gamification.event.ActiveMinuteRecordedEvent;
import com.eduflow.gamification.event.ChapterBossDefeatedEvent;
import com.eduflow.gamification.event.FinalBossDefeatedEvent;
import com.eduflow.gamification.event.LessonCompletedEvent;
import com.eduflow.gamification.event.QuizSubmittedEvent;
import com.eduflow.gamification.repository.ActiveLearningDailyRepository;
import com.eduflow.gamification.repository.DailyQuestRepository;
import com.eduflow.gamification.repository.PlayerProfileRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class GamificationRewardService {

    private static final Logger log = LoggerFactory.getLogger(GamificationRewardService.class);

    public static final int LESSON_COMPLETE_XP = 50;
    public static final int LESSON_COMPLETE_COINS = 10;
    public static final int ACTIVE_HOUR_TARGET_MINUTES = 60;
    public static final int ACTIVE_HOUR_XP = 120;
    public static final int ACTIVE_HOUR_COINS = 50;
    public static final int QUICK_RECAP_XP = 35;
    public static final int QUICK_RECAP_COINS = 15;
    public static final int PRACTICE_QUIZ_PASS_XP = 40;
    public static final int PRACTICE_QUIZ_PASS_COINS = 15;

    public record CycleRewardTier(int day, int xp, int coins, String badge, boolean megaChest) {
    }

    public static final List<CycleRewardTier> SEVEN_DAY_CYCLE_REWARDS = List.of(
            new CycleRewardTier(1, 25, 10, "DAILY_EXPLORER", false),
            new CycleRewardTier(2, 40, 15, null, false),
            new CycleRewardTier(3, 60, 25, null, false),
            new CycleRewardTier(4, 85, 35, null, false),
            new CycleRewardTier(5, 115, 50, null, false),
            new CycleRewardTier(6, 160, 70, null, false),
            new CycleRewardTier(7, 250, 120, "SEVEN_DAY_CHAMPION", true)
    );

    private static final String ACTIVE_MIN_KEY_PREFIX = "eduflow:active_minutes:";

    private final PlayerProfileService profileService;
    private final PlayerProfileRepository profileRepository;
    private final DailyQuestRepository questRepository;
    private final ActiveLearningDailyRepository activeLearningRepository;
    private final CourseRepository courseRepository;
    private final CourseModuleRepository moduleRepository;
    private final LessonRepository lessonRepository;
    private final LessonProgressRepository progressRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final UserRepository userRepository;
    private final CurriculumJsonCodec jsonCodec;
    private final StringRedisTemplate redisTemplate;
    private final ApplicationEventPublisher eventPublisher;

    public GamificationRewardService(
            PlayerProfileService profileService,
            PlayerProfileRepository profileRepository,
            DailyQuestRepository questRepository,
            ActiveLearningDailyRepository activeLearningRepository,
            CourseRepository courseRepository,
            CourseModuleRepository moduleRepository,
            LessonRepository lessonRepository,
            LessonProgressRepository progressRepository,
            EnrollmentRepository enrollmentRepository,
            UserRepository userRepository,
            CurriculumJsonCodec jsonCodec,
            StringRedisTemplate redisTemplate,
            ApplicationEventPublisher eventPublisher
    ) {
        this.profileService = profileService;
        this.profileRepository = profileRepository;
        this.questRepository = questRepository;
        this.activeLearningRepository = activeLearningRepository;
        this.courseRepository = courseRepository;
        this.moduleRepository = moduleRepository;
        this.lessonRepository = lessonRepository;
        this.progressRepository = progressRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.userRepository = userRepository;
        this.jsonCodec = jsonCodec;
        this.redisTemplate = redisTemplate;
        this.eventPublisher = eventPublisher;
    }

    // =========================================================================
    // Domain Event Handlers (called by async GamificationEventListener)
    // =========================================================================

    @Transactional
    public void processLessonCompleted(LessonCompletedEvent event) {
        if (event.skippedByBoss() || !profileService.isLearner(event.learnerId())) {
            return;
        }
        GamificationConfig cfg = resolveCourseConfig(event.courseId());
        if (!cfg.enabled()) {
            return;
        }
        if (cfg.xpEnabled()) {
            String badge = cfg.badgesEnabled() ? "FIRST_LESSON_STEP" : null;
            profileService.awardCourseRewards(
                    event.establishmentId(),
                    event.learnerId(),
                    event.courseId(),
                    LESSON_COMPLETE_XP,
                    LESSON_COMPLETE_COINS,
                    badge
            );
        }
        if (cfg.dailyQuestsEnabled()) {
            advanceQuestProgress(event.establishmentId(), event.learnerId(), QuestType.COMPLETE_LESSON, 1);
        }
    }

    @Transactional
    public void processChapterBossDefeated(ChapterBossDefeatedEvent event) {
        if (!profileService.isLearner(event.learnerId())) {
            return;
        }
        GamificationConfig cfg = resolveCourseConfig(event.courseId());
        if (!cfg.enabled()) {
            return;
        }
        if (cfg.badgesEnabled()) {
            String badge = event.fastTrack() ? "FAST_TRACK_SLAYER" : "CHAPTER_BOSS_SLAYER";
            profileService.awardRewards(event.establishmentId(), event.learnerId(), 0, 0, badge);
            if (event.ambushWon()) {
                profileService.awardRewards(event.establishmentId(), event.learnerId(), 0, 0, "CRITICAL_AMBUSH_HUNTER");
            }
        }
        if (cfg.dailyQuestsEnabled()) {
            advanceQuestProgress(event.establishmentId(), event.learnerId(), QuestType.DEFEAT_BOSS, 1);
        }
    }

    @Transactional
    public void processFinalBossDefeated(FinalBossDefeatedEvent event) {
        if (!profileService.isLearner(event.learnerId())) {
            return;
        }
        GamificationConfig cfg = resolveCourseConfig(event.courseId());
        if (!cfg.enabled()) {
            return;
        }
        if (cfg.badgesEnabled()) {
            profileService.awardRewards(event.establishmentId(), event.learnerId(), 0, 0, "COURSE_CITADEL_CHAMPION");
        }
        if (cfg.dailyQuestsEnabled()) {
            advanceQuestProgress(event.establishmentId(), event.learnerId(), QuestType.DEFEAT_BOSS, 1);
        }
    }

    @Transactional
    public void processQuizSubmitted(QuizSubmittedEvent event) {
        if (!event.practiceOnly() || !profileService.isLearner(event.learnerId())) {
            return;
        }
        int answered = Math.max(1, event.questionsAnswered());
        if (event.courseId() != null) {
            GamificationConfig cfg = resolveCourseConfig(event.courseId());
            if (!cfg.enabled()) {
                return;
            }
            if (cfg.dailyQuestsEnabled()) {
                advanceQuestProgress(event.establishmentId(), event.learnerId(), QuestType.PRACTICE_QUESTIONS, answered);
            }
            if ("QUICK_RECAP".equals(event.sourceKey())) {
                if (event.passed() && cfg.dailyQuestsEnabled()) {
                    advanceQuestProgress(event.establishmentId(), event.learnerId(), QuestType.QUICK_RECAP, 1);
                }
                return;
            }
            if (event.sourceKey() != null && (event.sourceKey().startsWith("CHAPTER_BOSS:") || event.sourceKey().startsWith("FINAL_BOSS:"))) {
                // Boss XP is already awarded synchronously in BossProgressionService
                return;
            }
            if (event.passed() && cfg.xpEnabled()) {
                profileService.awardCourseRewards(
                        event.establishmentId(),
                        event.learnerId(),
                        event.courseId(),
                        PRACTICE_QUIZ_PASS_XP,
                        PRACTICE_QUIZ_PASS_COINS,
                        null
                );
            }
            return;
        }

        advanceQuestProgress(event.establishmentId(), event.learnerId(), QuestType.PRACTICE_QUESTIONS, answered);
        if ("QUICK_RECAP".equals(event.sourceKey())) {
            if (event.passed()) {
                advanceQuestProgress(event.establishmentId(), event.learnerId(), QuestType.QUICK_RECAP, 1);
            }
            return;
        }
        if (event.passed()) {
            profileService.awardRewards(
                    event.establishmentId(),
                    event.learnerId(),
                    PRACTICE_QUIZ_PASS_XP,
                    PRACTICE_QUIZ_PASS_COINS,
                    null
            );
        }
    }

    @Transactional
    public void processActiveMinuteRecorded(ActiveMinuteRecordedEvent event) {
        if (!profileService.isLearner(event.learnerId())) {
            return;
        }
        advanceQuestProgress(event.establishmentId(), event.learnerId(), QuestType.ACTIVE_MINUTES, 1);
    }

    // =========================================================================
    // 7-Day Rolling Daily Login Reward + Streak + 1-Hour Active Learning Bonus
    // =========================================================================

    @Transactional
    public RewardsStatusResponse getRewardsStatus(AuthenticatedUser principal) {
        assertLearner(principal);
        return getRewardsStatusForDate(principal, LocalDate.now(ZoneOffset.UTC));
    }

    @Transactional
    public RewardsStatusResponse getRewardsStatusForDate(AuthenticatedUser principal, LocalDate today) {
        PlayerProfile profile = profileService.getOrCreateProfile(principal.establishmentId(), principal.userId());
        int activeMinutes = getActiveMinutesToday(principal.userId(), today);

        boolean dailyClaimed = today.equals(profile.getLastDailyLoginClaimDate());
        int effectiveStreak = PlayerProfileService.computeEffectiveStreak(profile, today);
        int activeCycleDay = PlayerProfileService.computeEffectiveCycleDay(profile, today);
        CycleRewardTier activeTier = rewardTierForDay(activeCycleDay);

        List<DailyCycleRewardItem> cycleItems = SEVEN_DAY_CYCLE_REWARDS.stream()
                .map(tier -> {
                    boolean isClaimed = dailyClaimed
                            ? tier.day() <= activeCycleDay
                            : tier.day() < activeCycleDay;
                    boolean isCurrent = tier.day() == activeCycleDay;
                    return new DailyCycleRewardItem(
                            tier.day(),
                            tier.xp(),
                            tier.coins(),
                            tier.badge(),
                            tier.megaChest(),
                            isClaimed,
                            isCurrent
                    );
                })
                .toList();

        boolean hourClaimed = today.equals(profile.getLastActiveHourClaimDate());
        boolean hourUnlocked = activeMinutes >= ACTIVE_HOUR_TARGET_MINUTES;

        return new RewardsStatusResponse(
                today,
                dailyClaimed,
                activeTier.xp(),
                activeTier.coins(),
                activeTier.badge(),
                effectiveStreak,
                profile.getLongestStreak(),
                activeCycleDay,
                cycleItems,
                activeMinutes,
                ACTIVE_HOUR_TARGET_MINUTES,
                hourUnlocked,
                hourClaimed,
                ACTIVE_HOUR_XP,
                ACTIVE_HOUR_COINS
        );
    }

    @Transactional
    public RewardClaimResponse claimDailyLoginReward(AuthenticatedUser principal) {
        assertLearner(principal);
        return claimDailyLoginRewardForDate(principal, LocalDate.now(ZoneOffset.UTC));
    }

    @Transactional
    public RewardClaimResponse claimDailyLoginRewardForDate(AuthenticatedUser principal, LocalDate today) {
        assertLearner(principal);
        PlayerProfile profile = profileService.getOrCreateProfile(principal.establishmentId(), principal.userId());
        if (today.equals(profile.getLastDailyLoginClaimDate())) {
            throw new ApiException(HttpStatus.CONFLICT, "DAILY_REWARD_ALREADY_CLAIMED", "Daily login chest already claimed today.");
        }

        LocalDate lastClaim = profile.getLastDailyLoginClaimDate();
        int nextStreak;
        int nextCycleDay;
        if (lastClaim != null && lastClaim.equals(today.minusDays(1))) {
            // Consecutive day: increment streak and advance rolling 1..7 cycle
            nextStreak = profile.getLoginStreak() + 1;
            int prevCycle = profile.getCycleDay();
            nextCycleDay = (prevCycle <= 0 || prevCycle >= 7) ? 1 : prevCycle + 1;
        } else {
            // First claim or missed at least 1 day: reset streak and rolling cycle to Day 1
            nextStreak = 1;
            nextCycleDay = 1;
        }

        profile.setLoginStreak(nextStreak);
        profile.setLongestStreak(Math.max(profile.getLongestStreak(), nextStreak));
        profile.setCycleDay(nextCycleDay);
        profile.setLastDailyLoginClaimDate(today);
        profileRepository.save(profile);

        CycleRewardTier tier = rewardTierForDay(nextCycleDay);
        PlayerProfile updated = profileService.awardRewards(
                principal.establishmentId(),
                principal.userId(),
                tier.xp(),
                tier.coins(),
                tier.badge()
        );
        return new RewardClaimResponse(
                tier.megaChest() ? "DAILY_LOGIN_MEGA_CHEST" : "DAILY_LOGIN",
                tier.xp(),
                tier.coins(),
                profileService.toResponse(updated, principal.fullName()),
                getRewardsStatusForDate(principal, today)
        );
    }

    @Transactional
    public RewardClaimResponse claimActiveHourBonus(AuthenticatedUser principal) {
        assertLearner(principal);
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        PlayerProfile profile = profileService.getOrCreateProfile(principal.establishmentId(), principal.userId());
        if (today.equals(profile.getLastActiveHourClaimDate())) {
            throw new ApiException(HttpStatus.CONFLICT, "ACTIVE_HOUR_ALREADY_CLAIMED", "1-Hour active learning bonus already claimed today.");
        }
        int activeMinutes = getActiveMinutesToday(principal.userId(), today);
        if (activeMinutes < ACTIVE_HOUR_TARGET_MINUTES) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "ACTIVE_HOUR_NOT_REACHED",
                    "Complete 60 verified active learning minutes today to unlock this chest (" + activeMinutes + "/60)."
            );
        }
        profile.setLastActiveHourClaimDate(today);
        profileRepository.save(profile);
        PlayerProfile updated = profileService.awardRewards(
                principal.establishmentId(),
                principal.userId(),
                ACTIVE_HOUR_XP,
                ACTIVE_HOUR_COINS,
                "DEDICATED_SCHOLAR_60M"
        );
        return new RewardClaimResponse(
                "ACTIVE_HOUR_BONUS",
                ACTIVE_HOUR_XP,
                ACTIVE_HOUR_COINS,
                profileService.toResponse(updated, principal.fullName()),
                getRewardsStatusForDate(principal, today)
        );
    }

    @Transactional
    public HeartbeatResponse recordActiveHeartbeat(AuthenticatedUser principal, HeartbeatRequest request) {
        assertLearner(principal);
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        if (!request.visible() || !request.recentlyInteracted()) {
            int current = getActiveMinutesToday(principal.userId(), today);
            return new HeartbeatResponse(false, current, ACTIVE_HOUR_TARGET_MINUTES, current >= ACTIVE_HOUR_TARGET_MINUTES);
        }

        int totalMinutes = incrementActiveMinute(principal.establishmentId(), principal.userId(), today);
        eventPublisher.publishEvent(new ActiveMinuteRecordedEvent(
                principal.establishmentId(),
                principal.userId(),
                today,
                totalMinutes
        ));

        return new HeartbeatResponse(true, totalMinutes, ACTIVE_HOUR_TARGET_MINUTES, totalMinutes >= ACTIVE_HOUR_TARGET_MINUTES);
    }

    private int incrementActiveMinute(UUID establishmentId, UUID userId, LocalDate today) {
        Integer redisMinutes = null;
        String key = activeMinutesRedisKey(userId, today);
        try {
            Long val = redisTemplate.opsForValue().increment(key);
            redisTemplate.expire(key, Duration.ofHours(48));
            if (val != null) {
                redisMinutes = val.intValue();
            }
        } catch (Exception ex) {
            log.debug("Redis active-minute INCR fallback to DB: {}", ex.getMessage());
        }

        ActiveLearningDaily daily = activeLearningRepository.findByLearnerIdAndActivityDate(userId, today)
                .orElseGet(() -> {
                    ActiveLearningDaily fresh = new ActiveLearningDaily();
                    fresh.setEstablishmentId(establishmentId);
                    fresh.setLearnerId(userId);
                    fresh.setActivityDate(today);
                    fresh.setActiveMinutes(0);
                    return fresh;
                });

        int nextMinutes = redisMinutes != null ? Math.max(daily.getActiveMinutes() + 1, redisMinutes) : daily.getActiveMinutes() + 1;
        daily.setActiveMinutes(nextMinutes);
        daily.setLastHeartbeatAt(Instant.now());
        activeLearningRepository.save(daily);
        return nextMinutes;
    }

    public int getActiveMinutesToday(UUID userId, LocalDate today) {
        int dbMinutes = activeLearningRepository.findByLearnerIdAndActivityDate(userId, today)
                .map(ActiveLearningDaily::getActiveMinutes)
                .orElse(0);
        try {
            String raw = redisTemplate.opsForValue().get(activeMinutesRedisKey(userId, today));
            if (raw != null) {
                return Math.max(dbMinutes, Integer.parseInt(raw));
            }
        } catch (Exception ignored) {
            // Fall back to DB count
        }
        return dbMinutes;
    }

    private String activeMinutesRedisKey(UUID userId, LocalDate today) {
        return ACTIVE_MIN_KEY_PREFIX + userId + ":" + today;
    }

    public static CycleRewardTier rewardTierForDay(int day) {
        int clamped = Math.max(1, Math.min(7, day));
        return SEVEN_DAY_CYCLE_REWARDS.get(clamped - 1);
    }

    // =========================================================================
    // General Platform-Wide Daily Quests (@Scheduled + Lazy Generation)
    // =========================================================================

    @Scheduled(cron = "0 5 0 * * *")
    @Transactional
    public void generateDailyQuestsForActiveLearnersScheduled() {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        List<User> users = userRepository.findAll();
        for (User u : users) {
            if (u.isActive() && u.getRole() == Role.LEARNER) {
                ensureDailyQuestsForLearner(u.getEstablishmentId(), u.getId(), today);
            }
        }
    }

    @Transactional
    public List<DailyQuestResponse> getTodayQuests(AuthenticatedUser principal) {
        assertLearner(principal);
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        List<DailyQuest> quests = ensureDailyQuestsForLearner(principal.establishmentId(), principal.userId(), today);
        return quests.stream().map(this::toQuestResponse).toList();
    }

    @Transactional
    public List<DailyQuest> ensureDailyQuestsForLearner(UUID establishmentId, UUID learnerId, LocalDate today) {
        List<DailyQuest> existing = questRepository.findAllByLearnerIdAndQuestDateOrderByCreatedAtAsc(learnerId, today);
        if (!existing.isEmpty()) {
            return existing;
        }

        List<DailyQuest> created = new ArrayList<>();

        // Quest 1: Finish 2 lessons in any course
        DailyQuest q1 = new DailyQuest();
        q1.setEstablishmentId(establishmentId);
        q1.setLearnerId(learnerId);
        q1.setQuestDate(today);
        q1.setCourseId(null);
        q1.setCourseCode(null);
        q1.setTitle("Finish 2 lessons in any course");
        q1.setDescription("Complete 2 learning steps across any of your enrolled courses.");
        q1.setQuestType(QuestType.COMPLETE_LESSON);
        q1.setTargetCount(2);
        q1.setXpReward(60);
        q1.setCoinsReward(25);
        created.add(questRepository.save(q1));

        // Quest 2: Defeat 1 Chapter Boss
        DailyQuest q2 = new DailyQuest();
        q2.setEstablishmentId(establishmentId);
        q2.setLearnerId(learnerId);
        q2.setQuestDate(today);
        q2.setCourseId(null);
        q2.setCourseCode(null);
        q2.setTitle("Defeat 1 Chapter Boss");
        q2.setDescription("Score 70% or higher in any Chapter Boss Arena or Module Mastery Check.");
        q2.setQuestType(QuestType.DEFEAT_BOSS);
        q2.setTargetCount(1);
        q2.setXpReward(90);
        q2.setCoinsReward(40);
        created.add(questRepository.save(q2));

        // Quest 3: Answer 5 practice questions
        DailyQuest q3 = new DailyQuest();
        q3.setEstablishmentId(establishmentId);
        q3.setLearnerId(learnerId);
        q3.setQuestDate(today);
        q3.setCourseId(null);
        q3.setCourseCode(null);
        q3.setTitle("Answer 5 practice questions");
        q3.setDescription("Answer 5 practice questions across Quick Recaps, Boss Challenges, or practice quizzes.");
        q3.setQuestType(QuestType.PRACTICE_QUESTIONS);
        q3.setTargetCount(5);
        q3.setXpReward(75);
        q3.setCoinsReward(30);
        created.add(questRepository.save(q3));

        return created;
    }

    @Transactional
    public RewardClaimResponse claimQuestReward(AuthenticatedUser principal, UUID questId) {
        assertLearner(principal);
        DailyQuest quest = questRepository.findByIdAndLearnerId(questId, principal.userId())
                .orElseThrow(() -> new ResourceNotFoundException("DailyQuest", questId));
        if (!quest.isCompleted()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "QUEST_NOT_COMPLETED", "Complete the quest objective before claiming.");
        }
        if (quest.isClaimed()) {
            throw new ApiException(HttpStatus.CONFLICT, "QUEST_ALREADY_CLAIMED", "Quest reward already claimed.");
        }
        quest.setClaimed(true);
        questRepository.save(quest);

        PlayerProfile updated = profileService.awardRewards(
                principal.establishmentId(),
                principal.userId(),
                quest.getXpReward(),
                quest.getCoinsReward(),
                "QUEST_FINISHER"
        );
        return new RewardClaimResponse(
                "DAILY_QUEST",
                quest.getXpReward(),
                quest.getCoinsReward(),
                profileService.toResponse(updated, principal.fullName()),
                getRewardsStatus(principal)
        );
    }

    private void advanceQuestProgress(UUID establishmentId, UUID learnerId, QuestType type, int delta) {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        List<DailyQuest> quests = ensureDailyQuestsForLearner(establishmentId, learnerId, today);
        for (DailyQuest q : quests) {
            if (q.getQuestType() != type || q.isCompleted()) {
                continue;
            }
            int next = Math.min(q.getTargetCount(), q.getCurrentCount() + Math.max(1, delta));
            q.setCurrentCount(next);
            if (next >= q.getTargetCount()) {
                q.setCompleted(true);
            }
            questRepository.save(q);
        }
    }

    private DailyQuestResponse toQuestResponse(DailyQuest q) {
        return new DailyQuestResponse(
                q.getId(),
                q.getQuestDate(),
                q.getCourseId(),
                q.getCourseCode(),
                q.getTitle(),
                q.getDescription(),
                q.getQuestType(),
                q.getTargetCount(),
                q.getCurrentCount(),
                q.getXpReward(),
                q.getCoinsReward(),
                q.isCompleted(),
                q.isClaimed()
        );
    }

    // =========================================================================
    // Quick Recap ("Rappel Éclair"): 3 Key Takeaways + 1 Flash Recall Question
    // =========================================================================

    @Transactional(readOnly = true)
    public QuickRecapResponse getQuickRecap(AuthenticatedUser principal) {
        assertLearner(principal);
        List<LessonProgress> completed = progressRepository
                .findAllByEstablishmentIdAndLearnerId(principal.establishmentId(), principal.userId())
                .stream()
                .filter(lp -> lp.getStatus() == ProgressStatus.COMPLETED)
                .sorted(Comparator.comparing(
                        (LessonProgress lp) -> lp.getCompletedAt() != null ? lp.getCompletedAt() : Instant.EPOCH
                ).reversed())
                .toList();

        for (LessonProgress lp : completed) {
            Optional<Lesson> lessonOpt = lessonRepository.findByIdAndEstablishmentId(lp.getLessonId(), principal.establishmentId());
            if (lessonOpt.isEmpty()) {
                continue;
            }
            Lesson lesson = lessonOpt.get();
            List<String> takeaways = jsonCodec.readTakeaways(lesson.getKeyTakeawaysJson());
            if (takeaways.isEmpty()) {
                continue;
            }
            CourseModule mod = moduleRepository.findById(lesson.getModuleId()).orElse(null);
            Course course = mod != null ? courseRepository.findById(mod.getCourseId()).orElse(null) : null;
            String courseCode = course != null ? course.getCode() : lp.getCourseStableKey();
            String courseTitle = course != null ? course.getTitle() : lp.getCourseStableKey();
            String courseLang = course != null ? course.getLanguage() : "en";

            String targetTakeaway = takeaways.get(0);
            List<QuickRecapOption> options = buildRecapOptions(targetTakeaway, courseLang);
            String prompt = "fr".equalsIgnoreCase(courseLang)
                    ? "Rappel Éclair : quel principe clé provient directement de la leçon « " + lesson.getTitle() + " » ?"
                    : "Quick Recall: Which core principle directly comes from \"" + lesson.getTitle() + "\"?";

            return new QuickRecapResponse(
                    true,
                    lesson.getId(),
                    lesson.getTitle(),
                    courseCode,
                    courseTitle,
                    courseLang,
                    takeaways,
                    prompt,
                    options,
                    QUICK_RECAP_XP
            );
        }

        return new QuickRecapResponse(false, null, null, null, null, "en", List.of(), null, List.of(), QUICK_RECAP_XP);
    }

    @Transactional
    public QuickRecapAnswerResponse submitQuickRecapAnswer(AuthenticatedUser principal, QuickRecapAnswerRequest request) {
        assertLearner(principal);
        Lesson lesson = lessonRepository.findByIdAndEstablishmentId(request.lessonId(), principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Lesson", request.lessonId()));
        CourseModule mod = moduleRepository.findById(lesson.getModuleId()).orElse(null);
        UUID courseId = mod != null ? mod.getCourseId() : null;

        boolean correct = "opt-a".equals(request.selectedOptionId());
        int xpAwarded = 0;
        int coinsAwarded = 0;

        if (correct) {
            boolean allowXp = courseId == null || resolveCourseConfig(courseId).enabled();
            if (allowXp) {
                xpAwarded = QUICK_RECAP_XP;
                coinsAwarded = QUICK_RECAP_COINS;
                profileService.awardCourseRewards(principal.establishmentId(), principal.userId(), courseId, xpAwarded, coinsAwarded, null);
            }
        }
        eventPublisher.publishEvent(new QuizSubmittedEvent(
                principal.establishmentId(),
                principal.userId(),
                courseId,
                "QUICK_RECAP",
                correct ? 100.0 : 0.0,
                correct,
                true,
                1
        ));

        PlayerProfileResponse profile = profileService.getProfileResponse(principal);
        return new QuickRecapAnswerResponse(correct, "opt-a", xpAwarded, coinsAwarded, profile);
    }

    private List<QuickRecapOption> buildRecapOptions(String correctTakeaway, String lang) {
        if ("fr".equalsIgnoreCase(lang)) {
            return List.of(
                    new QuickRecapOption("opt-a", correctTakeaway),
                    new QuickRecapOption("opt-b", "Les contraintes d'intégrité sont toujours désactivées en production pour gagner du temps."),
                    new QuickRecapOption("opt-c", "Il faut systématiquement faire confiance à l'horloge locale du navigateur sans vérification serveur.")
            );
        }
        return List.of(
                new QuickRecapOption("opt-a", correctTakeaway),
                new QuickRecapOption("opt-b", "Skipping validation and ignoring boundaries guarantees O(1) execution in all cases."),
                new QuickRecapOption("opt-c", "Client-side state alone should always override server-side authoritative rules.")
        );
    }

    public GamificationConfig resolveCourseConfig(UUID courseId) {
        if (courseId == null) {
            return GamificationConfig.fullGame();
        }
        return courseRepository.findById(courseId)
                .map(c -> jsonCodec.readGamificationConfig(c.getGamificationConfigJson()))
                .orElse(GamificationConfig.fullGame());
    }

    private void assertLearner(AuthenticatedUser principal) {
        if (principal.role() != Role.LEARNER) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "LEARNER_ONLY_FEATURE",
                    "Daily rewards, streaks, and daily quests are strictly for learner accounts."
            );
        }
    }
}
