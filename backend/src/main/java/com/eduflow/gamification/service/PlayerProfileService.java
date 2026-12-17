package com.eduflow.gamification.service;

import com.eduflow.auth.domain.User;
import com.eduflow.auth.repository.UserRepository;
import com.eduflow.auth.security.AuthenticatedUser;
import com.eduflow.gamification.api.GamificationDtos.PlayerProfileResponse;
import com.eduflow.gamification.api.GamificationDtos.UpdatePlayerPreferencesRequest;
import com.eduflow.gamification.domain.PlayerProfile;
import com.eduflow.gamification.domain.RankTier;
import com.eduflow.gamification.domain.UiSkin;
import com.eduflow.gamification.repository.PlayerProfileRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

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
    private final UserRepository userRepository;
    private final LeaderboardService leaderboardService;
    private final ObjectMapper objectMapper;

    public PlayerProfileService(
            PlayerProfileRepository profileRepository,
            UserRepository userRepository,
            LeaderboardService leaderboardService,
            ObjectMapper objectMapper
    ) {
        this.profileRepository = profileRepository;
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
            PlayerProfile saved = profileRepository.save(fresh);
            leaderboardService.updateScore(establishmentId, userId, saved.getXp(), saved.getRankTier());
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
        PlayerProfile profile = getOrCreateProfile(establishmentId, userId);
        long nextXp = profile.getXp() + Math.max(0, xpDelta);
        profile.setXp(nextXp);
        profile.setLevel(calculateLevel(nextXp));
        profile.setRankTier(RankTier.fromXp(nextXp));
        profile.setCoins(profile.getCoins() + Math.max(0, coinsDelta));

        if (badgeCode != null && !badgeCode.isBlank()) {
            Set<String> badges = new LinkedHashSet<>(readBadges(profile.getBadgesJson()));
            badges.add(badgeCode);
            profile.setBadgesJson(objectMapper.writeValueAsString(new ArrayList<>(badges)));
        }

        profile = profileRepository.save(profile);
        leaderboardService.updateScore(establishmentId, userId, profile.getXp(), profile.getRankTier());
        return profile;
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

    public PlayerProfileResponse toResponse(PlayerProfile profile, String fullName) {
        int rank = leaderboardService.getUserRank(profile.getEstablishmentId(), profile.getUserId(), profile.getXp());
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
                rank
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
