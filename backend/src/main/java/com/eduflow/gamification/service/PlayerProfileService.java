package com.eduflow.gamification.service;

import com.eduflow.auth.domain.Role;
import com.eduflow.auth.domain.User;
import com.eduflow.auth.repository.UserRepository;
import com.eduflow.auth.security.AuthenticatedUser;
import com.eduflow.gamification.api.GamificationDtos.PlayerProfileResponse;
import com.eduflow.gamification.api.GamificationDtos.UpdatePlayerPreferencesRequest;
import com.eduflow.gamification.domain.CourseXp;
import com.eduflow.gamification.domain.PlayerProfile;
import com.eduflow.gamification.domain.RankTier;
import com.eduflow.gamification.domain.UiSkin;
import com.eduflow.gamification.repository.CourseXpRepository;
import com.eduflow.gamification.repository.PlayerProfileRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
public class PlayerProfileService {

    public static final long XP_PER_LEVEL = 250L;
    private static final TypeReference<List<String>> STRING_LIST_TYPE = new TypeReference<>() {
    };

    private final PlayerProfileRepository profileRepository;
    private final CourseXpRepository courseXpRepository;
    private final UserRepository userRepository;
    private final LeaderboardService leaderboardService;
    private final ObjectMapper objectMapper;

    public PlayerProfileService(
            PlayerProfileRepository profileRepository,
            CourseXpRepository courseXpRepository,
            UserRepository userRepository,
            LeaderboardService leaderboardService,
            ObjectMapper objectMapper
    ) {
        this.profileRepository = profileRepository;
        this.courseXpRepository = courseXpRepository;
        this.userRepository = userRepository;
        this.leaderboardService = leaderboardService;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public PlayerProfile getOrCreateProfile(UUID establishmentId, UUID userId) {
        return profileRepository.findByUserId(userId).orElseGet(() -> {
            PlayerProfile fresh = new PlayerProfile();
            fresh.setEstablishmentId(establishmentId);
            fresh.setUserId(userId);
            fresh.setUiSkin(UiSkin.GAME);
            fresh.setXp(0L);
            fresh.setLevel(1);
            fresh.setRankTier(RankTier.BRONZE);
            fresh.setAvatarId("explorer-1");
            fresh.setCoins(0);
            fresh.setBadgesJson("[]");
            fresh.setLoginStreak(0);
            fresh.setLongestStreak(0);
            fresh.setCycleDay(0);
            PlayerProfile saved = profileRepository.save(fresh);
            if (isLearner(userId)) {
                leaderboardService.updateScore(establishmentId, userId, saved.getXp(), saved.getRankTier());
            }
            return saved;
        });
    }

    @Transactional
    public PlayerProfileResponse getProfileResponse(AuthenticatedUser principal) {
        PlayerProfile profile = getOrCreateProfile(principal.establishmentId(), principal.userId());
        return toResponse(profile, principal.fullName());
    }

    @Transactional
    public PlayerProfileResponse getProfileResponse(UUID establishmentId, UUID userId) {
        PlayerProfile profile = getOrCreateProfile(establishmentId, userId);
        String fullName = userRepository.findById(userId).map(User::getFullName).orElse("Learner");
        return toResponse(profile, fullName);
    }

    @Transactional
    public PlayerProfileResponse updatePreferences(AuthenticatedUser principal, UpdatePlayerPreferencesRequest request) {
        PlayerProfile profile = getOrCreateProfile(principal.establishmentId(), principal.userId());
        if (request.uiSkin() != null) {
            profile.setUiSkin(request.uiSkin());
        }
        if (request.avatarId() != null && !request.avatarId().isBlank()) {
            profile.setAvatarId(request.avatarId().trim());
        }
        profile = profileRepository.save(profile);
        return toResponse(profile, principal.fullName());
    }

    @Transactional
    public PlayerProfile awardRewards(
            UUID establishmentId,
            UUID userId,
            int xpDelta,
            int coinsDelta,
            String badgeCode
    ) {
        return awardCourseRewards(establishmentId, userId, null, xpDelta, coinsDelta, badgeCode);
    }

    @Transactional
    public PlayerProfile awardCourseRewards(
            UUID establishmentId,
            UUID userId,
            UUID courseId,
            int xpDelta,
            int coinsDelta,
            String badgeCode
    ) {
        PlayerProfile profile = getOrCreateProfile(establishmentId, userId);
        if (!isLearner(userId)) {
            // Strictly isolate rewards/XP/leaderboards to LEARNER accounts
            return profile;
        }

        int safeXp = Math.max(0, xpDelta);
        int safeCoins = Math.max(0, coinsDelta);

        long nextXp = profile.getXp() + safeXp;
        profile.setXp(nextXp);
        profile.setLevel(calculateLevel(nextXp));
        profile.setRankTier(RankTier.fromXp(nextXp));
        profile.setCoins(profile.getCoins() + safeCoins);

        if (badgeCode != null && !badgeCode.isBlank()) {
            Set<String> badges = new LinkedHashSet<>(readBadges(profile.getBadgesJson()));
            badges.add(badgeCode);
            profile.setBadgesJson(objectMapper.writeValueAsString(new ArrayList<>(badges)));
        }

        profile = profileRepository.save(profile);
        leaderboardService.updateScore(establishmentId, userId, profile.getXp(), profile.getRankTier());

        if (courseId != null && safeXp > 0) {
            CourseXp courseXp = courseXpRepository.findByCourseIdAndUserId(courseId, userId)
                    .orElseGet(() -> {
                        CourseXp fresh = new CourseXp();
                        fresh.setEstablishmentId(establishmentId);
                        fresh.setCourseId(courseId);
                        fresh.setUserId(userId);
                        fresh.setXp(0L);
                        return fresh;
                    });
            courseXp.setXp(courseXp.getXp() + safeXp);
            courseXp = courseXpRepository.save(courseXp);
            leaderboardService.updateCourseScore(courseId, userId, courseXp.getXp());
        }

        return profile;
    }

    public boolean isLearner(UUID userId) {
        return userRepository.findById(userId)
                .map(u -> u.getRole() == Role.LEARNER)
                .orElse(true);
    }

    public static int calculateLevel(long xp) {
        return (int) (Math.max(0L, xp) / XP_PER_LEVEL) + 1;
    }

    public static long floorXpForLevel(int level) {
        return Math.max(0, level - 1) * XP_PER_LEVEL;
    }

    public static long nextLevelXp(int level) {
        return Math.max(1, level) * XP_PER_LEVEL;
    }

    public static int computeEffectiveStreak(PlayerProfile profile, LocalDate today) {
        LocalDate lastClaim = profile.getLastDailyLoginClaimDate();
        if (lastClaim == null) {
            return 0;
        }
        if (lastClaim.equals(today) || lastClaim.equals(today.minusDays(1))) {
            return profile.getLoginStreak();
        }
        return 0;
    }

    public static int computeEffectiveCycleDay(PlayerProfile profile, LocalDate today) {
        LocalDate lastClaim = profile.getLastDailyLoginClaimDate();
        if (lastClaim == null) {
            return 1;
        }
        if (lastClaim.equals(today)) {
            return Math.max(1, Math.min(7, profile.getCycleDay()));
        }
        if (lastClaim.equals(today.minusDays(1))) {
            int prev = profile.getCycleDay();
            return (prev <= 0 || prev >= 7) ? 1 : prev + 1;
        }
        // Missed a day -> reset to Day 1
        return 1;
    }

    public PlayerProfileResponse toResponse(PlayerProfile profile, String fullName) {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        int rank = leaderboardService.getUserRank(profile.getEstablishmentId(), profile.getUserId(), profile.getXp());
        int effectiveStreak = computeEffectiveStreak(profile, today);
        int effectiveCycleDay = computeEffectiveCycleDay(profile, today);
        return new PlayerProfileResponse(
                profile.getUserId(),
                fullName,
                profile.getUiSkin(),
                profile.getXp(),
                profile.getLevel(),
                floorXpForLevel(profile.getLevel()),
                nextLevelXp(profile.getLevel()),
                profile.getRankTier(),
                profile.getAvatarId(),
                profile.getCoins(),
                readBadges(profile.getBadgesJson()),
                rank,
                effectiveStreak,
                profile.getLongestStreak(),
                effectiveCycleDay
        );
    }

    public List<String> readBadges(String json) {
        if (json == null || json.isBlank()) {
            return List.of();
        }
        try {
            return objectMapper.readValue(json, STRING_LIST_TYPE);
        } catch (Exception ignored) {
            return List.of();
        }
    }
}
