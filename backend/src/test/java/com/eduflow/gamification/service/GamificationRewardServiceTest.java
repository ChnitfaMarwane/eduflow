package com.eduflow.gamification.service;

import com.eduflow.auth.domain.Role;
import com.eduflow.auth.repository.UserRepository;
import com.eduflow.auth.security.AuthenticatedUser;
import com.eduflow.common.error.ApiException;
import com.eduflow.curriculum.domain.Course;
import com.eduflow.curriculum.domain.GamificationConfig;
import com.eduflow.curriculum.repository.CourseModuleRepository;
import com.eduflow.curriculum.repository.CourseRepository;
import com.eduflow.curriculum.repository.EnrollmentRepository;
import com.eduflow.curriculum.repository.LessonProgressRepository;
import com.eduflow.curriculum.repository.LessonRepository;
import com.eduflow.curriculum.service.CurriculumJsonCodec;
import com.eduflow.gamification.api.GamificationDtos.HeartbeatRequest;
import com.eduflow.gamification.api.GamificationDtos.HeartbeatResponse;
import com.eduflow.gamification.api.GamificationDtos.PlayerProfileResponse;
import com.eduflow.gamification.api.GamificationDtos.RewardClaimResponse;
import com.eduflow.gamification.domain.ActiveLearningDaily;
import com.eduflow.gamification.domain.PlayerProfile;
import com.eduflow.gamification.domain.RankTier;
import com.eduflow.gamification.domain.UiSkin;
import com.eduflow.gamification.event.ActiveMinuteRecordedEvent;
import com.eduflow.gamification.event.LessonCompletedEvent;
import com.eduflow.gamification.repository.ActiveLearningDailyRepository;
import com.eduflow.gamification.repository.DailyQuestRepository;
import com.eduflow.gamification.repository.PlayerProfileRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.test.util.ReflectionTestUtils;
import tools.jackson.databind.ObjectMapper;

import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class GamificationRewardServiceTest {

    @Mock
    private PlayerProfileService profileService;
    @Mock
    private PlayerProfileRepository profileRepository;
    @Mock
    private DailyQuestRepository questRepository;
    @Mock
    private ActiveLearningDailyRepository activeLearningRepository;
    @Mock
    private CourseRepository courseRepository;
    @Mock
    private CourseModuleRepository moduleRepository;
    @Mock
    private LessonRepository lessonRepository;
    @Mock
    private LessonProgressRepository progressRepository;
    @Mock
    private EnrollmentRepository enrollmentRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private StringRedisTemplate redisTemplate;
    @Mock
    private ValueOperations<String, String> valueOperations;
    @Mock
    private ApplicationEventPublisher eventPublisher;

    private CurriculumJsonCodec jsonCodec;
    private GamificationRewardService service;
    private UUID estId;
    private UUID userId;
    private AuthenticatedUser principal;

    @BeforeEach
    void setUp() {
        jsonCodec = new CurriculumJsonCodec(new ObjectMapper());
        service = new GamificationRewardService(
                profileService,
                profileRepository,
                questRepository,
                activeLearningRepository,
                courseRepository,
                moduleRepository,
                lessonRepository,
                progressRepository,
                enrollmentRepository,
                userRepository,
                jsonCodec,
                redisTemplate,
                eventPublisher
        );
        estId = UUID.randomUUID();
        userId = UUID.randomUUID();
        principal = new AuthenticatedUser(userId, estId, "learner@eduflow.dev", "Amine Benali", Role.LEARNER);
    }

    @Test
    void heartbeatIgnoresHiddenOrIdleTabAndRecordsVerifiedActiveMinute() {
        when(activeLearningRepository.findByLearnerIdAndActivityDate(eq(userId), any(LocalDate.class)))
                .thenReturn(Optional.empty());

        // Hidden tab is NOT counted
        HeartbeatResponse idle = service.recordActiveHeartbeat(principal, new HeartbeatRequest(false, true));
        assertThat(idle.recorded()).isFalse();
        verify(eventPublisher, never()).publishEvent(any(ActiveMinuteRecordedEvent.class));

        // Visible + recent interaction increments Redis & DB and publishes event
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.increment(anyString())).thenReturn(60L);
        when(activeLearningRepository.save(any(ActiveLearningDaily.class))).thenAnswer(inv -> inv.getArgument(0));

        HeartbeatResponse active = service.recordActiveHeartbeat(principal, new HeartbeatRequest(true, true));
        assertThat(active.recorded()).isTrue();
        assertThat(active.activeMinutesToday()).isEqualTo(60);
        assertThat(active.activeHourUnlocked()).isTrue();
        verify(eventPublisher).publishEvent(any(ActiveMinuteRecordedEvent.class));
    }

    @Test
    void dailyLoginClaimTracksSevenDayRollingCycleAndResetsOnMissedDay() {
        PlayerProfile profile = new PlayerProfile();
        profile.setEstablishmentId(estId);
        profile.setUserId(userId);
        when(profileService.getOrCreateProfile(estId, userId)).thenReturn(profile);
        when(profileService.awardRewards(eq(estId), eq(userId), any(Integer.class), any(Integer.class), any()))
                .thenReturn(profile);
        when(profileService.toResponse(profile, "Amine Benali")).thenAnswer(inv ->
                new PlayerProfileResponse(
                        userId, "Amine Benali", UiSkin.GAME, 25, 1, 0, 250, RankTier.BRONZE,
                        "explorer-1", 10, List.of("DAILY_EXPLORER"), 1,
                        profile.getLoginStreak(), profile.getLongestStreak(), profile.getCycleDay()
                )
        );
        when(activeLearningRepository.findByLearnerIdAndActivityDate(eq(userId), any(LocalDate.class)))
                .thenReturn(Optional.empty());

        LocalDate wednesday = LocalDate.of(2026, 12, 16);

        // Day 1 (Wednesday): +25 XP, streak=1, cycleDay=1
        RewardClaimResponse day1 = service.claimDailyLoginRewardForDate(principal, wednesday);
        assertThat(day1.xpAwarded()).isEqualTo(25);
        assertThat(day1.coinsAwarded()).isEqualTo(10);
        assertThat(profile.getLoginStreak()).isEqualTo(1);
        assertThat(profile.getCycleDay()).isEqualTo(1);
        assertThat(day1.rewardsStatus().cycleRewards()).hasSize(7);

        // Second claim same day throws 409 CONFLICT
        assertThatThrownBy(() -> service.claimDailyLoginRewardForDate(principal, wednesday))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("already claimed");

        // Consecutive Days 2..7 (Thu..Tue) escalate up to Day 7 Mega Chest (+250 XP)
        for (int offset = 1; offset <= 6; offset++) {
            RewardClaimResponse claimed = service.claimDailyLoginRewardForDate(principal, wednesday.plusDays(offset));
            int expectedDay = offset + 1;
            assertThat(profile.getCycleDay()).isEqualTo(expectedDay);
            assertThat(profile.getLoginStreak()).isEqualTo(expectedDay);
            if (expectedDay == 7) {
                assertThat(claimed.xpAwarded()).isEqualTo(250);
                assertThat(claimed.rewardKind()).isEqualTo("DAILY_LOGIN_MEGA_CHEST");
            }
        }

        // Next Wednesday (Day 8 consecutive): cycle rolls back to Day 1 while streak continues to 8
        RewardClaimResponse day8 = service.claimDailyLoginRewardForDate(principal, wednesday.plusDays(7));
        assertThat(day8.xpAwarded()).isEqualTo(25);
        assertThat(profile.getCycleDay()).isEqualTo(1);
        assertThat(profile.getLoginStreak()).isEqualTo(8);

        // Miss a day (skip Thursday, log in Friday): both streak and cycleDay reset to 1
        RewardClaimResponse afterMiss = service.claimDailyLoginRewardForDate(principal, wednesday.plusDays(9));
        assertThat(afterMiss.xpAwarded()).isEqualTo(25);
        assertThat(profile.getCycleDay()).isEqualTo(1);
        assertThat(profile.getLoginStreak()).isEqualTo(1);
        assertThat(profile.getLongestStreak()).isEqualTo(8);
    }

    @Test
    void professorAndStaffAreBlockedFromLearnerRewardsAndQuests() {
        AuthenticatedUser professor = new AuthenticatedUser(
                UUID.randomUUID(), estId, "instructor@eduflow.dev", "Dr. Sarah Jenkins", Role.INSTRUCTOR
        );
        assertThatThrownBy(() -> service.getRewardsStatus(professor))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("strictly for learner");
        assertThatThrownBy(() -> service.claimDailyLoginReward(professor))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("strictly for learner");
        assertThatThrownBy(() -> service.getTodayQuests(professor))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("strictly for learner");
    }

    @Test
    void dailyQuestsAreGeneralPlatformWideNotTiedToAnySingleCourse() {
        when(questRepository.findAllByLearnerIdAndQuestDateOrderByCreatedAtAsc(eq(userId), any(LocalDate.class)))
                .thenReturn(List.of());
        when(questRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        var quests = service.getTodayQuests(principal);
        assertThat(quests).hasSize(3);
        assertThat(quests).allSatisfy(q -> {
            assertThat(q.courseId()).isNull();
            assertThat(q.courseCode()).isNull();
        });
    }

    @Test
    void lessonCompletedEventRespectsInstructorPerCourseGamificationToggle() {
        UUID courseId = UUID.randomUUID();
        Course disabledCourse = new Course();
        ReflectionTestUtils.setField(disabledCourse, "id", courseId);
        disabledCourse.setGamificationConfigJson(jsonCodec.writeGamificationConfig(GamificationConfig.simpleAcademic()));
        when(profileService.isLearner(userId)).thenReturn(true);
        when(courseRepository.findById(courseId)).thenReturn(Optional.of(disabledCourse));

        service.processLessonCompleted(new LessonCompletedEvent(
                estId, userId, courseId, UUID.randomUUID(), UUID.randomUUID(), "ALGO101-L1", false
        ));

        verify(profileService, never()).awardCourseRewards(any(), any(), any(), any(Integer.class), any(Integer.class), any());
    }
}
