package com.eduflow.gamification.service;

import com.eduflow.auth.domain.Role;
import com.eduflow.auth.domain.User;
import com.eduflow.auth.repository.UserRepository;
import com.eduflow.common.error.ResourceNotFoundException;
import com.eduflow.curriculum.domain.Course;
import com.eduflow.curriculum.repository.CourseRepository;
import com.eduflow.gamification.api.GamificationDtos.CourseLeaderboardResponse;
import com.eduflow.gamification.api.GamificationDtos.LeaderboardEntryResponse;
import com.eduflow.gamification.api.GamificationDtos.LeaderboardResponse;
import com.eduflow.gamification.domain.CourseXp;
import com.eduflow.gamification.domain.PlayerProfile;
import com.eduflow.gamification.domain.RankTier;
import com.eduflow.gamification.repository.CourseXpRepository;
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
 * Real-time Global & Per-Course Leaderboards backed by Redis Sorted Sets:
 * - Global leaderboard: `leaderboard:global` (+ tier buckets)
 * - Local Course leaderboard: `leaderboard:course:{courseId}`
 * Strictly includes LEARNER accounts only, with seamless PostgreSQL fallback when Redis is unavailable.
 */
@Service
public class LeaderboardService {

    private static final Logger log = LoggerFactory.getLogger(LeaderboardService.class);
    public static final String GLOBAL_LEADERBOARD_KEY = "leaderboard:global";
    private static final String GLOBAL_TIER_KEY_PREFIX = "leaderboard:global:tier:";
    private static final String COURSE_LEADERBOARD_KEY_PREFIX = "leaderboard:course:";

    private final StringRedisTemplate redisTemplate;
    private final PlayerProfileRepository profileRepository;
    private final CourseXpRepository courseXpRepository;
    private final CourseRepository courseRepository;
    private final UserRepository userRepository;

    public LeaderboardService(
            StringRedisTemplate redisTemplate,
            PlayerProfileRepository profileRepository,
            CourseXpRepository courseXpRepository,
            CourseRepository courseRepository,
            UserRepository userRepository
    ) {
        this.redisTemplate = redisTemplate;
        this.profileRepository = profileRepository;
        this.courseXpRepository = courseXpRepository;
        this.courseRepository = courseRepository;
        this.userRepository = userRepository;
    }

    public void updateScore(UUID establishmentId, UUID userId, long xp, RankTier rankTier) {
        try {
            redisTemplate.opsForZSet().add(GLOBAL_LEADERBOARD_KEY, userId.toString(), xp);
            for (RankTier tier : RankTier.values()) {
                String tierKey = keyForTier(tier);
                if (tier == rankTier) {
                    redisTemplate.opsForZSet().add(tierKey, userId.toString(), xp);
                } else {
                    redisTemplate.opsForZSet().remove(tierKey, userId.toString());
                }
            }
        } catch (Exception ex) {
            log.debug("Redis global leaderboard ZADD skipped (fallback to DB): {}", ex.getMessage());
        }
    }

    public void removeFromGlobalLeaderboard(UUID userId) {
        try {
            redisTemplate.opsForZSet().remove(GLOBAL_LEADERBOARD_KEY, userId.toString());
            for (RankTier tier : RankTier.values()) {
                redisTemplate.opsForZSet().remove(keyForTier(tier), userId.toString());
            }
        } catch (Exception ex) {
            log.debug("Redis global leaderboard ZREM skipped: {}", ex.getMessage());
        }
    }

    public void updateCourseScore(UUID courseId, UUID userId, long courseXp) {
        if (courseId == null) {
            return;
        }
        try {
            redisTemplate.opsForZSet().add(keyForCourse(courseId), userId.toString(), courseXp);
        } catch (Exception ex) {
            log.debug("Redis course leaderboard ZADD skipped (fallback to DB): {}", ex.getMessage());
        }
    }

    public int getUserRank(UUID establishmentId, UUID userId, long fallbackXp) {
        Map<UUID, User> learners = loadEstablishmentLearners(establishmentId);
        if (!learners.containsKey(userId)) {
            return 0;
        }
        List<PlayerProfile> learnerProfiles = profileRepository.findAllByEstablishmentIdOrderByXpDesc(establishmentId)
                .stream()
                .filter(p -> learners.containsKey(p.getUserId()))
                .toList();
        for (int i = 0; i < learnerProfiles.size(); i++) {
            if (learnerProfiles.get(i).getUserId().equals(userId)) {
                return i + 1;
            }
        }
        return learnerProfiles.isEmpty() ? 1 : learnerProfiles.size() + 1;
    }

    @Transactional(readOnly = true)
    public LeaderboardResponse getLeaderboard(UUID establishmentId, UUID currentUserId, String tierParam, int limit) {
        int safeLimit = Math.max(1, Math.min(limit, 50));
        RankTier requestedTier = parseTier(tierParam);
        String tierFilter = requestedTier == null ? "ALL" : requestedTier.name();

        Map<UUID, User> learnerMap = loadEstablishmentLearners(establishmentId);

        List<PlayerProfile> dbProfiles = (requestedTier == null
                ? profileRepository.findAllByEstablishmentIdOrderByXpDesc(establishmentId)
                : profileRepository.findAllByEstablishmentIdAndRankTierOrderByXpDesc(establishmentId, requestedTier))
                .stream()
                .filter(p -> learnerMap.containsKey(p.getUserId()))
                .toList();

        Map<UUID, PlayerProfile> profileMap = dbProfiles.stream()
                .collect(Collectors.toMap(PlayerProfile::getUserId, Function.identity(), (a, b) -> a));

        List<LeaderboardEntryResponse> entries = readGlobalFromRedis(requestedTier, safeLimit, currentUserId, profileMap, learnerMap);
        if (entries.isEmpty() && !dbProfiles.isEmpty()) {
            for (PlayerProfile p : dbProfiles) {
                updateScore(establishmentId, p.getUserId(), p.getXp(), p.getRankTier());
            }
            entries = buildRankedProfileEntries(dbProfiles, learnerMap, currentUserId, safeLimit);
        }

        PlayerProfile mine = learnerMap.containsKey(currentUserId)
                ? profileRepository.findByUserIdAndEstablishmentId(currentUserId, establishmentId).orElse(null)
                : null;
        long myXp = mine != null ? mine.getXp() : 0L;
        RankTier myTier = mine != null ? mine.getRankTier() : RankTier.BRONZE;
        int myRank = mine != null ? getUserRank(establishmentId, currentUserId, myXp) : 0;

        return new LeaderboardResponse(tierFilter, myRank, myXp, myTier, entries);
    }

    @Transactional(readOnly = true)
    public CourseLeaderboardResponse getCourseLeaderboard(
            UUID establishmentId,
            UUID courseId,
            UUID currentUserId,
            int limit
    ) {
        int safeLimit = Math.max(1, Math.min(limit, 50));
        Course course = courseRepository.findByIdAndEstablishmentId(courseId, establishmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Course", courseId));

        Map<UUID, User> learnerMap = loadEstablishmentLearners(establishmentId);
        List<CourseXp> dbRows = courseXpRepository
                .findAllByEstablishmentIdAndCourseIdOrderByXpDesc(establishmentId, courseId)
                .stream()
                .filter(row -> learnerMap.containsKey(row.getUserId()))
                .toList();

        Map<UUID, CourseXp> courseXpByUser = dbRows.stream()
                .collect(Collectors.toMap(CourseXp::getUserId, Function.identity(), (a, b) -> a));
        Map<UUID, PlayerProfile> profileByUser = profileRepository.findAllByEstablishmentIdOrderByXpDesc(establishmentId)
                .stream()
                .filter(p -> learnerMap.containsKey(p.getUserId()))
                .collect(Collectors.toMap(PlayerProfile::getUserId, Function.identity(), (a, b) -> a));

        List<LeaderboardEntryResponse> entries = readCourseFromRedis(
                courseId, safeLimit, currentUserId, courseXpByUser, profileByUser, learnerMap
        );
        if (entries.isEmpty() && !dbRows.isEmpty()) {
            for (CourseXp row : dbRows) {
                updateCourseScore(courseId, row.getUserId(), row.getXp());
            }
            List<LeaderboardEntryResponse> ranked = new ArrayList<>();
            int rank = 1;
            for (CourseXp row : dbRows.stream().limit(safeLimit).toList()) {
                User u = learnerMap.get(row.getUserId());
                PlayerProfile p = profileByUser.get(row.getUserId());
                ranked.add(new LeaderboardEntryResponse(
                        rank++,
                        row.getUserId(),
                        u != null ? u.getFullName() : "Learner",
                        p != null ? p.getAvatarId() : "explorer-1",
                        row.getXp(),
                        p != null ? p.getLevel() : PlayerProfileService.calculateLevel(row.getXp()),
                        p != null ? p.getRankTier() : RankTier.fromXp(row.getXp()),
                        row.getUserId().equals(currentUserId)
                ));
            }
            entries = ranked;
        }

        long myCourseXp = 0L;
        int myRank = 0;
        if (learnerMap.containsKey(currentUserId)) {
            for (int i = 0; i < dbRows.size(); i++) {
                if (dbRows.get(i).getUserId().equals(currentUserId)) {
                    myRank = i + 1;
                    myCourseXp = dbRows.get(i).getXp();
                    break;
                }
            }
        }

        return new CourseLeaderboardResponse(
                course.getId(),
                course.getCode(),
                course.getTitle(),
                myRank,
                myCourseXp,
                entries
        );
    }

    private List<LeaderboardEntryResponse> readGlobalFromRedis(
            RankTier requestedTier,
            int limit,
            UUID currentUserId,
            Map<UUID, PlayerProfile> profileMap,
            Map<UUID, User> learnerMap
    ) {
        try {
            String key = requestedTier == null ? GLOBAL_LEADERBOARD_KEY : keyForTier(requestedTier);
            Set<ZSetOperations.TypedTuple<String>> tuples =
                    redisTemplate.opsForZSet().reverseRangeWithScores(key, 0, Math.max(limit * 2L, 50L) - 1);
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
                User u = learnerMap.get(uid);
                if (profile == null || u == null) {
                    continue;
                }
                long score = tuple.getScore() != null ? tuple.getScore().longValue() : profile.getXp();
                result.add(new LeaderboardEntryResponse(
                        rank++,
                        uid,
                        u.getFullName(),
                        profile.getAvatarId(),
                        score,
                        profile.getLevel(),
                        profile.getRankTier(),
                        uid.equals(currentUserId)
                ));
                if (result.size() >= limit) {
                    break;
                }
            }
            return result;
        } catch (Exception ex) {
            log.debug("Redis global leaderboard ZREVRANGE fallback to DB: {}", ex.getMessage());
            return List.of();
        }
    }

    private List<LeaderboardEntryResponse> readCourseFromRedis(
            UUID courseId,
            int limit,
            UUID currentUserId,
            Map<UUID, CourseXp> courseXpByUser,
            Map<UUID, PlayerProfile> profileByUser,
            Map<UUID, User> learnerMap
    ) {
        try {
            Set<ZSetOperations.TypedTuple<String>> tuples =
                    redisTemplate.opsForZSet().reverseRangeWithScores(keyForCourse(courseId), 0, Math.max(limit * 2L, 50L) - 1);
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
                User u = learnerMap.get(uid);
                CourseXp row = courseXpByUser.get(uid);
                if (u == null || row == null) {
                    continue;
                }
                PlayerProfile p = profileByUser.get(uid);
                long score = tuple.getScore() != null ? tuple.getScore().longValue() : row.getXp();
                result.add(new LeaderboardEntryResponse(
                        rank++,
                        uid,
                        u.getFullName(),
                        p != null ? p.getAvatarId() : "explorer-1",
                        score,
                        p != null ? p.getLevel() : PlayerProfileService.calculateLevel(score),
                        p != null ? p.getRankTier() : RankTier.fromXp(score),
                        uid.equals(currentUserId)
                ));
                if (result.size() >= limit) {
                    break;
                }
            }
            return result;
        } catch (Exception ex) {
            log.debug("Redis course leaderboard ZREVRANGE fallback to DB: {}", ex.getMessage());
            return List.of();
        }
    }

    private List<LeaderboardEntryResponse> buildRankedProfileEntries(
            List<PlayerProfile> dbProfiles,
            Map<UUID, User> learnerMap,
            UUID currentUserId,
            int limit
    ) {
        List<PlayerProfile> sorted = dbProfiles.stream()
                .sorted(Comparator.comparingLong(PlayerProfile::getXp).reversed())
                .limit(limit)
                .toList();
        List<LeaderboardEntryResponse> ranked = new ArrayList<>(sorted.size());
        for (int i = 0; i < sorted.size(); i++) {
            PlayerProfile p = sorted.get(i);
            User u = learnerMap.get(p.getUserId());
            ranked.add(new LeaderboardEntryResponse(
                    i + 1,
                    p.getUserId(),
                    u != null ? u.getFullName() : "Learner",
                    p.getAvatarId(),
                    p.getXp(),
                    p.getLevel(),
                    p.getRankTier(),
                    p.getUserId().equals(currentUserId)
            ));
        }
        return ranked;
    }

    private Map<UUID, User> loadEstablishmentLearners(UUID establishmentId) {
        return userRepository.findAll().stream()
                .filter(u -> u.isActive()
                        && u.getRole() == Role.LEARNER
                        && establishmentId.equals(u.getEstablishmentId()))
                .collect(Collectors.toMap(User::getId, Function.identity(), (a, b) -> a));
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

    private String keyForTier(RankTier tier) {
        return GLOBAL_TIER_KEY_PREFIX + tier.name();
    }

    public static String keyForCourse(UUID courseId) {
        return COURSE_LEADERBOARD_KEY_PREFIX + courseId;
    }
}
