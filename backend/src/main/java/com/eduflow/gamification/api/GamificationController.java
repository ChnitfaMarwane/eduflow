package com.eduflow.gamification.api;

import com.eduflow.auth.security.AuthenticatedUser;
import com.eduflow.auth.security.SecurityUtils;
import com.eduflow.gamification.api.GamificationDtos.BossBattleStartResponse;
import com.eduflow.gamification.api.GamificationDtos.BossBattleSubmitRequest;
import com.eduflow.gamification.api.GamificationDtos.BossBattleSubmitResponse;
import com.eduflow.gamification.api.GamificationDtos.CourseAdventureMapResponse;
import com.eduflow.gamification.api.GamificationDtos.CourseLeaderboardResponse;
import com.eduflow.gamification.api.GamificationDtos.DailyQuestResponse;
import com.eduflow.gamification.api.GamificationDtos.HeartbeatRequest;
import com.eduflow.gamification.api.GamificationDtos.HeartbeatResponse;
import com.eduflow.gamification.api.GamificationDtos.LeaderboardResponse;
import com.eduflow.gamification.api.GamificationDtos.PlayerProfileResponse;
import com.eduflow.gamification.api.GamificationDtos.QuickRecapAnswerRequest;
import com.eduflow.gamification.api.GamificationDtos.QuickRecapAnswerResponse;
import com.eduflow.gamification.api.GamificationDtos.QuickRecapResponse;
import com.eduflow.gamification.api.GamificationDtos.RewardClaimResponse;
import com.eduflow.gamification.api.GamificationDtos.RewardsStatusResponse;
import com.eduflow.gamification.api.GamificationDtos.UpdatePlayerPreferencesRequest;
import com.eduflow.gamification.service.BossProgressionService;
import com.eduflow.gamification.service.GamificationRewardService;
import com.eduflow.gamification.service.LeaderboardService;
import com.eduflow.gamification.service.PlayerProfileService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/gamification")
@Tag(name = "Gamification & Chapter Bosses", description = "Decoupled event-driven game layer, leagues, daily rewards, quests, quick recap, and Chapter Boss fast-track progression")
public class GamificationController {

    private final PlayerProfileService profileService;
    private final LeaderboardService leaderboardService;
    private final GamificationRewardService rewardService;
    private final BossProgressionService bossService;

    public GamificationController(
            PlayerProfileService profileService,
            LeaderboardService leaderboardService,
            GamificationRewardService rewardService,
            BossProgressionService bossService
    ) {
        this.profileService = profileService;
        this.leaderboardService = leaderboardService;
        this.rewardService = rewardService;
        this.bossService = bossService;
    }

    @GetMapping("/profile")
    @Operation(summary = "Get current learner's decoupled Player Profile (UI skin, XP, level, rank, coins, badges)")
    public PlayerProfileResponse getProfile() {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        return profileService.getProfileResponse(principal);
    }

    @PatchMapping("/profile/preferences")
    @Operation(summary = "Update Player Profile preferences (UI skin GAME/CLASSIC and avatar)")
    public PlayerProfileResponse updatePreferences(@Valid @RequestBody UpdatePlayerPreferencesRequest request) {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        return profileService.updatePreferences(principal, request);
    }

    @GetMapping("/leaderboard")
    @Operation(summary = "Get real-time Global League Leaderboard backed by Redis Sorted Set (leaderboard:global)")
    public LeaderboardResponse getLeaderboard(
            @RequestParam(defaultValue = "ALL") String tier,
            @RequestParam(defaultValue = "20") int limit
    ) {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        return leaderboardService.getLeaderboard(principal.establishmentId(), principal.userId(), tier, limit);
    }

    @GetMapping("/courses/{courseId}/leaderboard")
    @Operation(summary = "Get real-time Local Course Leaderboard backed by Redis Sorted Set (leaderboard:course:{courseId})")
    public CourseLeaderboardResponse getCourseLeaderboard(
            @PathVariable UUID courseId,
            @RequestParam(defaultValue = "20") int limit
    ) {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        return leaderboardService.getCourseLeaderboard(principal.establishmentId(), courseId, principal.userId(), limit);
    }

    @GetMapping("/rewards/status")
    @Operation(summary = "Get Daily Login Chest and 1-Hour Active Learning Bonus status")
    public RewardsStatusResponse getRewardsStatus() {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        return rewardService.getRewardsStatus(principal);
    }

    @PostMapping("/rewards/daily-login")
    @Operation(summary = "Claim Daily Login Reward Chest")
    public RewardClaimResponse claimDailyLogin() {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        return rewardService.claimDailyLoginReward(principal);
    }

    @PostMapping("/rewards/active-hour")
    @Operation(summary = "Claim 1-Hour Active Learning Bonus Chest (requires 60 verified active minutes)")
    public RewardClaimResponse claimActiveHour() {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        return rewardService.claimActiveHourBonus(principal);
    }

    @PostMapping("/heartbeat")
    @Operation(summary = "Record a verified 60-second active learning heartbeat (visible tab + recent interaction)")
    public HeartbeatResponse recordHeartbeat(@Valid @RequestBody HeartbeatRequest request) {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        return rewardService.recordActiveHeartbeat(principal, request);
    }

    @GetMapping("/quests")
    @Operation(summary = "List today's optional course-based daily quests (lazily generated if needed)")
    public List<DailyQuestResponse> listQuests() {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        return rewardService.getTodayQuests(principal);
    }

    @PostMapping("/quests/{questId}/claim")
    @Operation(summary = "Claim XP & coin rewards for a completed daily quest")
    public RewardClaimResponse claimQuest(@PathVariable UUID questId) {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        return rewardService.claimQuestReward(principal, questId);
    }

    @GetMapping("/recap")
    @Operation(summary = "Get Quick Recap (Rappel Éclair): 3 key takeaways of last completed lesson + 1 flash recall question")
    public QuickRecapResponse getQuickRecap() {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        return rewardService.getQuickRecap(principal);
    }

    @PostMapping("/recap/answer")
    @Operation(summary = "Submit Quick Recap flash recall answer for bonus XP")
    public QuickRecapAnswerResponse submitRecapAnswer(@Valid @RequestBody QuickRecapAnswerRequest request) {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        return rewardService.submitQuickRecapAnswer(principal, request);
    }

    @GetMapping("/courses/{courseId}/adventure-map")
    @Operation(summary = "Get Course Adventure Map with Chapter unlock status, stepping-stone lessons, Chapter Bosses, and Final Course Boss")
    public CourseAdventureMapResponse getCourseAdventureMap(@PathVariable UUID courseId) {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        return bossService.getCourseAdventureMap(principal, courseId);
    }

    @PostMapping("/bosses/{bossId}/start")
    @Operation(summary = "Start a Chapter Boss or Final Course Boss practice battle (15% random Ambush Critical Hit when enabled)")
    public BossBattleStartResponse startBossBattle(
            @PathVariable UUID bossId,
            @RequestParam(required = false) Boolean forceAmbush
    ) {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        return bossService.startBossBattle(principal, bossId, forceAmbush);
    }

    @PostMapping("/bosses/{bossId}/submit")
    @Operation(summary = "Submit Boss Battle answers: on victory (>=70%), auto-completes remaining chapter lessons (COMPLETED_BY_BOSS_SKIP) and unlocks next chapter")
    public BossBattleSubmitResponse submitBossBattle(
            @PathVariable UUID bossId,
            @Valid @RequestBody BossBattleSubmitRequest request
    ) {
        AuthenticatedUser principal = SecurityUtils.currentUser();
        return bossService.submitBossBattle(principal, bossId, request);
    }
}
