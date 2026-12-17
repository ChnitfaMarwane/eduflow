package com.eduflow.gamification.service;

import com.eduflow.auth.domain.User;
import com.eduflow.auth.repository.UserRepository;
import com.eduflow.gamification.api.GamificationDtos.LeaderboardEntryResponse;
import com.eduflow.gamification.api.GamificationDtos.LeaderboardResponse;
import com.eduflow.gamification.domain.PlayerProfile;
import com.eduflow.gamification.domain.RankTier;
import com.eduflow.gamification.repository.PlayerProfileRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ZSetOperations;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Real-time Leagues & Leaderboards backed by Redis Sorted Sets (ZADD / ZREVRANGE),
 * with seamless PostgreSQL fallback when Redis is unavailable (e.g. unit tests or offline dev).
 */
@Service
public class LeaderboardService {

    private static final Logger log = LoggerFactory.getLogger(LeaderboardService.class);
    private static final String LEADERBOARD_KEY_PREFIX = "eduflow:leaderboard:est:";

    private final StringRedisTemplate redisTemplate;
    private final PlayerProfileRepository profileRepository;
    private final UserRepository userRepository;

    public LeaderboardService(
            StringRedisTemplate redisTemplate,
            PlayerProfileRepository profileRepository,
            UserRepository userRepository
    ) {
        this.redisTemplate = redisTemplate;
        this.profileRepository = profileRepository;
        this.userRepository = userRepository;
    }

    public void updateScore(UUID establishmentId, UUID userId, long xp, RankTier rankTier) {
        try {
            String allKey = keyForAll(establishmentId);
            redisTemplate.opsForZSet().add(allKey, userId.toString(), xp);

            // Keep tier-specific sorted sets clean when a learner promotes across tiers
            for (RankTier tier : RankTier.values()) {
                String tierKey = keyForTier(establishmentId, tier);
                if (tier == rankTier) {
                    redisTemplate.opsForZSet().add(tierKey, userId.toString(), xp);
                } else {
                    redisTemplate.opsForZSet().remove(tierKey, userId.toString());
                }
            }
        } catch (Exception ex) {
            log.debug("Redis leaderboard ZADD skipped (fallback to DB): {}", ex.getMessage());
        }
    }

    public int getUserRank(UUID establishmentId, UUID userId, long fallbackXp) {
        try {
            Long reverseRank = redisTemplate.opsForZSet().reverseRank(keyForAll(establishmentId), userId.toString());
            if (reverseRank != null) {
                return reverseRank.intValue() + 1;
            }
        } catch (Exception ex) {
            log.debug("Redis leaderboard rank lookup failed: {}", ex.getMessage());
        }
        List<PlayerProfile> profiles = profileRepository.findAllByEstablishmentIdOrderByXpDesc(establishmentId);
        for (int i = 0; i < profiles.size(); i++) {
            if (profiles.get(i).getUserId().equals(userId)) {
                return i + 1;
            }
        }
        return profiles.isEmpty() ? 1 : profiles.size() + 1;
    }

    @Transactional(readOnly = true)
    public LeaderboardResponse getLeaderboard(UUID establishmentId, UUID currentUserId, String tierParam, int limit) {
        int safeLimit = Math.max(1, Math.min(limit, 50));
        RankTier requestedTier = parseTier(tierParam);
        String tierFilter = requestedTier == null ? "ALL" : requestedTier.name();

        List<PlayerProfile> dbProfiles = requestedTier == null
                ? profileRepository.findAllByEstablishmentIdOrderByXpDesc(establishmentId)
                : profileRepository.findAllByEstablishmentIdAndRankTierOrderByXpDesc(establishmentId, requestedTier);

        Map<UUID, PlayerProfile> profileMap = dbProfiles.stream()
                .collect(Collectors.toMap(PlayerProfile::getUserId, Function.identity(), (a, b) -> a));
        Map<UUID, User> userMap = userRepository.findAllById(profileMap.keySet()).stream()
                .collect(Collectors.toMap(User::getId, Function.identity()));

        // Try reading top entries from Redis Sorted Set first; warm Redis if empty
        List<LeaderboardEntryResponse> entries = readFromRedis(establishmentId, requestedTier, safeLimit, currentUserId, profileMap, userMap);
        if (entries.isEmpty() && !dbProfiles.isEmpty()) {
            // Hydrate Redis from DB profiles
            for (PlayerProfile p : dbProfiles) {
                updateScore(establishmentId, p.getUserId(), p.getXp(), p.getRankTier());
            }
            entries = dbProfiles.stream()
                    .sorted(Comparator.comparingLong(PlayerProfile::getXp).reversed())
                    .limit(safeLimit)
                    .toList()
                    .stream()
                    .map(p -> toEntry(0, p, userMap.get(p.getUserId()), currentUserId))
                    .toList();
            // Assign 1-based ranks
            List<LeaderboardEntryResponse> ranked = new ArrayList<>(entries.size());
            for (int i = 0; i < entries.size(); i++) {
                LeaderboardEntryResponse e = entries.get(i);
                ranked.add(new LeaderboardEntryResponse(
                        i + 1, e.userId(), e.fullName(), e.avatarId(), e.xp(), e.level(), e.rankTier(), e.isCurrentUser()
                ));
            }
            entries = ranked;
        }

        PlayerProfile mine = profileRepository.findByUserIdAndEstablishmentId(currentUserId, establishmentId).orElse(null);
        long myXp = mine != null ? mine.getXp() : 0L;
        RankTier myTier = mine != null ? mine.getRankTier() : RankTier.BRONZE;
        int myRank = getUserRank(establishmentId, currentUserId, myXp);

        return new LeaderboardResponse(tierFilter, myRank, myXp, myTier, entries);
    }

    private List<LeaderboardEntryResponse> readFromRedis(
            UUID establishmentId,
            RankTier requestedTier,
            int limit,
            UUID currentUserId,
            Map<UUID, PlayerProfile> profileMap,
            Map<UUID, User> userMap
    ) {
        try {
            String key = requestedTier == null ? keyForAll(establishmentId) : keyForTier(establishmentId, requestedTier);
            Set<ZSetOperations.TypedTuple<String>> tuples =
                    redisTemplate.opsForZSet().reverseRangeWithScores(key, 0, limit - 1);
            if (tuples == null || tuples.isEmpty()) {
                return List.of();
            }
            List<LeaderboardEntryResponse> result = new ArrayList<>();
            int rank = 1;
            for (ZSetOperations.TypedTuple<String> tuple : tuples) {
                if (tuple.getValue() == null) {
                    continue;
                }
                UUID uid = UUID.fromString(tuple.getValue());
                PlayerProfile profile = profileMap.get(uid);
                if (profile == null) {
                    continue;
                }
                long score = tuple.getScore() != null ? tuple.getScore().longValue() : profile.getXp();
                User u = userMap.get(uid);
                result.add(new LeaderboardEntryResponse(
                        rank++,
                        uid,
                        u != null ? u.getFullName() : "Learner",
                        profile.getAvatarId(),
                        score,
                        profile.getLevel(),
                        profile.getRankTier(),
                        uid.equals(currentUserId)
                ));
            }
            return result;
        } catch (Exception ex) {
            log.debug("Redis leaderboard ZREVRANGE fallback to DB: {}", ex.getMessage());
            return List.of();
        }
    }

    private LeaderboardEntryResponse toEntry(int rank, PlayerProfile p, User u, UUID currentUserId) {
        return new LeaderboardEntryResponse(
                rank,
                p.getUserId(),
                u != null ? u.getFullName() : "Learner",
                p.getAvatarId(),
                p.getXp(),
                p.getLevel(),
                p.getRankTier(),
                p.getUserId().equals(currentUserId)
        );
    }

    private RankTier parseTier(String tierParam) {
        if (tierParam == null || tierParam.isBlank() || "ALL".equalsIgnoreCase(tierParam)) {
            return null;
        }
        try {
            return RankTier.valueOf(tierParam.trim().toUpperCase());
        } catch (IllegalArgumentException ignored) {
            return null;
        }
    }

    private String keyForAll(UUID establishmentId) {
        return LEADERBOARD_KEY_PREFIX + establishmentId + ":all";
    }

    private String keyForTier(UUID establishmentId, RankTier tier) {
        return LEADERBOARD_KEY_PREFIX + establishmentId + ":tier:" + tier.name();
    }
}
