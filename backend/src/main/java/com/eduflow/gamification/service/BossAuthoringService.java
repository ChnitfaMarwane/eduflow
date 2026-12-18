package com.eduflow.gamification.service;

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
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Professor Boss Authoring (Chapter Bosses &amp; Final Course Boss) and the live Boss Strike Check
 * that drives real-time combat animations without ever leaking the correct answer.
 */
@Service
public class BossAuthoringService {

    public static final int MAX_OPTIONS = 8;
    public static final int MAX_QUESTIONS = 60;
    public static final int HITS_TO_DEFEAT = 5;
    public static final int AMBUSH_BASE_PLAYER_DAMAGE = 30;
    public static final int NORMAL_PLAYER_DAMAGE = 25;
    public static final int POTION_HEAL_AMOUNT = 35;
    public static final int MIN_BASE_HIT = 15;

    private static final TypeReference<List<StoredBossQuestion>> QUESTION_LIST_TYPE = new TypeReference<>() {
    };

    private final CourseRepository courseRepository;
    private final CourseModuleRepository moduleRepository;
    private final BossEncounterRepository bossRepository;
    private final ObjectMapper objectMapper;

    public BossAuthoringService(
            CourseRepository courseRepository,
            CourseModuleRepository moduleRepository,
            BossEncounterRepository bossRepository,
            ObjectMapper objectMapper
    ) {
        this.courseRepository = courseRepository;
        this.moduleRepository = moduleRepository;
        this.bossRepository = bossRepository;
        this.objectMapper = objectMapper;
    }

    // ------------------------------------------------------------------ authoring

    @Transactional(readOnly = true)
    public List<BossDetailResponse> listBosses(AuthenticatedUser principal, UUID courseId) {
        requireAuthor(principal);
        requireCourse(principal, courseId);

        Map<UUID, Integer> moduleOrder = new HashMap<>();
        for (CourseModule m : moduleRepository.findAllByCourseIdOrderByOrderIndexAsc(courseId)) {
            moduleOrder.put(m.getId(), m.getOrderIndex());
        }

        return bossRepository.findAllByCourseIdAndEstablishmentId(courseId, principal.establishmentId()).stream()
                .sorted(Comparator
                        .comparingInt((BossEncounter b) -> b.getBossType() == BossType.FINAL_BOSS ? 1 : 0)
                        .thenComparingInt(b -> moduleOrder.getOrDefault(b.getModuleId(), Integer.MAX_VALUE)))
                .map(this::toDetail)
                .toList();
    }

    @Transactional
    public BossDetailResponse upsertChapterBoss(
            AuthenticatedUser principal,
            UUID courseId,
            UUID moduleId,
            UpsertBossRequest request
    ) {
        requireAuthor(principal);
        Course course = requireCourse(principal, courseId);
        CourseModule module = moduleRepository.findByIdAndEstablishmentId(moduleId, principal.establishmentId())
                .filter(m -> courseId.equals(m.getCourseId()))
                .orElseThrow(() -> new ResourceNotFoundException("CourseModule", moduleId));

        BossEncounter boss = bossRepository.findByModuleId(moduleId)
                .filter(b -> principal.establishmentId().equals(b.getEstablishmentId()))
                .orElseGet(() -> {
                    BossEncounter fresh = new BossEncounter();
                    fresh.setEstablishmentId(principal.establishmentId());
                    fresh.setCourseId(course.getId());
                    fresh.setModuleId(module.getId());
                    fresh.setBossType(BossType.CHAPTER_BOSS);
                    fresh.setTitle("Chapter Boss: " + module.getTitle());
                    return fresh;
                });

        applyRequest(boss, request);
        return toDetail(bossRepository.save(boss));
    }

    @Transactional
    public BossDetailResponse upsertFinalBoss(AuthenticatedUser principal, UUID courseId, UpsertBossRequest request) {
        requireAuthor(principal);
        Course course = requireCourse(principal, courseId);

        BossEncounter boss = bossRepository.findByCourseIdAndBossType(courseId, BossType.FINAL_BOSS)
                .filter(b -> principal.establishmentId().equals(b.getEstablishmentId()))
                .orElseGet(() -> {
                    BossEncounter fresh = new BossEncounter();
                    fresh.setEstablishmentId(principal.establishmentId());
                    fresh.setCourseId(course.getId());
                    fresh.setModuleId(null);
                    fresh.setBossType(BossType.FINAL_BOSS);
                    fresh.setTitle("Final Boss: " + course.getTitle());
                    fresh.setThemeKey("citadel");
                    fresh.setAvatarEmoji("👑");
                    fresh.setMaxHp(250);
                    fresh.setXpReward(500);
                    fresh.setFastTrackBonusXp(0);
                    fresh.setCoinsReward(200);
                    return fresh;
                });

        applyRequest(boss, request);
        return toDetail(bossRepository.save(boss));
    }

    // ------------------------------------------------------------------ live strike

    /**
     * Instantly resolves a single answer strike. Damage numbers are computed server-side so the client
     * animations can never be tampered with, and the correct option id is never returned.
     */
    @Transactional(readOnly = true)
    public BossStrikeCheckResponse checkStrike(AuthenticatedUser principal, UUID bossId, BossStrikeCheckRequest request) {
        BossEncounter boss = bossRepository.findByIdAndEstablishmentId(bossId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("BossEncounter", bossId));

        List<StoredBossQuestion> questions = readQuestions(boss.getQuestionsJson());
        List<StoredBossQuestion> pool = request.ambush() ? readQuestions(boss.getAmbushQuestionsJson()) : questions;

        StoredBossQuestion question = pool.stream()
                .filter(q -> q.id() != null && q.id().equals(request.questionId()))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("BossQuestion", request.questionId()));

        boolean correct = request.optionId() != null
                && question.correctOptionId() != null
                && request.optionId().trim().equalsIgnoreCase(question.correctOptionId().trim());

        int hitsRequired = Math.min(HITS_TO_DEFEAT, Math.max(1, questions.size()));
        int baseHit = Math.max(MIN_BASE_HIT, (int) Math.ceil((double) boss.getMaxHp() / hitsRequired));

        if (correct) {
            if (request.potionReady()) {
                // Heal Potion earned after 2 wrong answers: next right answer heals Hero instead of damaging Boss
                return new BossStrikeCheckResponse(
                        true,
                        0,
                        0,
                        POTION_HEAL_AMOUNT
                );
            }
            return new BossStrikeCheckResponse(
                    true,
                    request.ambush() ? baseHit * 2 : baseHit,
                    0,
                    0
            );
        }
        return new BossStrikeCheckResponse(
                false,
                0,
                request.ambush() ? AMBUSH_BASE_PLAYER_DAMAGE : NORMAL_PLAYER_DAMAGE,
                0
        );
    }

    // ------------------------------------------------------------------ question normalisation

    /**
     * Converts tolerant authoring input into the canonical stored wire format, validating every question.
     *
     * @throws ApiException 400 {@code INVALID_BOSS} when a question cannot be made valid
     */
    public static List<StoredBossQuestion> normalizeQuestions(List<BossQuestionInput> inputs, boolean ambush) {
        if (inputs == null || inputs.isEmpty()) {
            return List.of();
        }
        if (inputs.size() > MAX_QUESTIONS) {
            throw invalid("A boss can hold at most " + MAX_QUESTIONS + " questions.");
        }
        List<StoredBossQuestion> result = new ArrayList<>();
        Set<String> usedIds = new HashSet<>();
        int number = 0;
        for (BossQuestionInput in : inputs) {
            number++;
            if (in == null) {
                throw invalid("Question #" + number + " is empty.");
            }
            String prompt = in.prompt() == null ? "" : in.prompt().trim();
            if (prompt.isEmpty() || prompt.length() > 1000) {
                throw invalid("Question #" + number + " needs a prompt (1-1000 characters).");
            }

            NormalizedOptions normalized = normalizeOptions(in.options(), in.correctIndex(), number);
            String correctId = resolveCorrectOption(in, normalized, number);

            String id = in.id() == null ? "" : in.id().trim();
            if (id.isEmpty() || id.length() > 64 || !usedIds.add(id)) {
                do {
                    id = (ambush ? "a-" : "q-") + UUID.randomUUID().toString().substring(0, 8);
                } while (!usedIds.add(id));
            }

            String difficulty = in.difficulty() == null || in.difficulty().isBlank()
                    ? (ambush ? "CRITICAL" : "MEDIUM")
                    : in.difficulty().trim().toUpperCase(java.util.Locale.ROOT);
            String explanation = in.explanation() == null || in.explanation().isBlank() ? null : in.explanation().trim();

            result.add(new StoredBossQuestion(id, prompt, normalized.options(), correctId, difficulty, explanation));
        }
        return result;
    }

    private record NormalizedOptions(List<BossQuestionOption> options, String mappedCorrectIdFromIndex) {
    }

    private static NormalizedOptions normalizeOptions(List<Object> raw, Integer correctIndex, int number) {
        if (raw == null || raw.isEmpty() || raw.size() > MAX_OPTIONS) {
            throw invalid("Question #" + number + " needs between 2 and " + MAX_OPTIONS + " options.");
        }
        List<BossQuestionOption> options = new ArrayList<>();
        Set<String> ids = new HashSet<>();
        String mappedCorrectId = null;
        for (int i = 0; i < raw.size(); i++) {
            Object o = raw.get(i);
            String letter = String.valueOf((char) ('a' + options.size()));
            String id = letter;
            String text;
            if (o instanceof Map<?, ?> map) {
                Object rawId = map.get("id");
                if (rawId != null && !String.valueOf(rawId).isBlank()) {
                    id = String.valueOf(rawId).trim();
                }
                Object rawText = map.get("text") != null ? map.get("text") : map.get("label");
                text = rawText == null ? "" : String.valueOf(rawText).trim();
            } else if (o instanceof BossQuestionOption opt) {
                id = opt.id() == null || opt.id().isBlank() ? letter : opt.id().trim();
                text = opt.text() == null ? "" : opt.text().trim();
            } else {
                text = o == null ? "" : String.valueOf(o).trim();
            }
            if (text.isEmpty()) {
                continue;
            }
            if (text.length() > 500) {
                throw invalid("Question #" + number + " option " + (i + 1) + " exceeds 500 characters.");
            }
            if (!ids.add(id.toLowerCase(java.util.Locale.ROOT))) {
                throw invalid("Question #" + number + " has duplicate option ids.");
            }
            options.add(new BossQuestionOption(id, text));
            if (correctIndex != null && correctIndex == i) {
                mappedCorrectId = id;
            }
        }
        if (options.size() < 2) {
            throw invalid("Question #" + number + " needs at least 2 non-empty options.");
        }
        return new NormalizedOptions(options, mappedCorrectId);
    }

    private static String resolveCorrectOption(BossQuestionInput in, NormalizedOptions normalized, int number) {
        if (in.correctOptionId() != null && !in.correctOptionId().isBlank()) {
            String wanted = in.correctOptionId().trim();
            for (BossQuestionOption o : normalized.options()) {
                if (o.id().equalsIgnoreCase(wanted)) {
                    return o.id();
                }
            }
            throw invalid("Question #" + number + " correct option does not match any option.");
        }
        if (normalized.mappedCorrectIdFromIndex() != null) {
            return normalized.mappedCorrectIdFromIndex();
        }
        throw invalid("Question #" + number + " must declare exactly one correct option.");
    }

    // ------------------------------------------------------------------ helpers

    private void applyRequest(BossEncounter boss, UpsertBossRequest req) {
        if (req == null) {
            throw invalid("Request body is required.");
        }
        if (req.title() != null) {
            boss.setTitle(requireText(req.title(), "title", 255));
        }
        if (req.subtitle() != null) {
            boss.setSubtitle(req.subtitle().isBlank() ? null : requireText(req.subtitle(), "subtitle", 255));
        }
        if (req.themeKey() != null && !req.themeKey().isBlank()) {
            boss.setThemeKey(requireText(req.themeKey(), "themeKey", 64));
        }
        if (req.avatarEmoji() != null && !req.avatarEmoji().isBlank()) {
            boss.setAvatarEmoji(requireText(req.avatarEmoji(), "avatarEmoji", 16));
        }
        boss.setMaxHp(inRange(req.maxHp(), boss.getMaxHp(), 10, 10_000, "maxHp"));
        boss.setPassThresholdPct(inRange(req.passThresholdPct(), boss.getPassThresholdPct(), 1, 100, "passThresholdPct"));
        boss.setXpReward(inRange(req.xpReward(), boss.getXpReward(), 0, 100_000, "xpReward"));
        boss.setFastTrackBonusXp(inRange(req.fastTrackBonusXp(), boss.getFastTrackBonusXp(), 0, 100_000, "fastTrackBonusXp"));
        boss.setCoinsReward(inRange(req.coinsReward(), boss.getCoinsReward(), 0, 100_000, "coinsReward"));

        if (req.questions() != null) {
            boss.setQuestionsJson(writeQuestions(normalizeQuestions(req.questions(), false)));
        }
        if (req.ambushQuestions() != null) {
            boss.setAmbushQuestionsJson(writeQuestions(normalizeQuestions(req.ambushQuestions(), true)));
        }
    }

    private BossDetailResponse toDetail(BossEncounter b) {
        return new BossDetailResponse(
                b.getId(),
                b.getCourseId(),
                b.getModuleId(),
                b.getBossType(),
                b.getTitle(),
                b.getSubtitle(),
                b.getThemeKey(),
                b.getAvatarEmoji(),
                b.getMaxHp(),
                b.getPassThresholdPct(),
                b.getXpReward(),
                b.getFastTrackBonusXp(),
                b.getCoinsReward(),
                readQuestions(b.getQuestionsJson()),
                readQuestions(b.getAmbushQuestionsJson())
        );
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

    private String writeQuestions(List<StoredBossQuestion> questions) {
        return objectMapper.writeValueAsString(questions);
    }

    private Course requireCourse(AuthenticatedUser principal, UUID courseId) {
        return courseRepository.findByIdAndEstablishmentId(courseId, principal.establishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Course", courseId));
    }

    private static void requireAuthor(AuthenticatedUser principal) {
        if (!principal.canAuthorCurriculum()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Only instructors and staff can author bosses.");
        }
    }

    private static String requireText(String value, String field, int max) {
        String t = value == null ? "" : value.trim();
        if (t.isEmpty() || t.length() > max) {
            throw invalid("'" + field + "' must be 1-" + max + " characters.");
        }
        return t;
    }

    private static int inRange(Integer value, int current, int min, int max, String field) {
        if (value == null) {
            return current;
        }
        if (value < min || value > max) {
            throw invalid("'" + field + "' must be between " + min + " and " + max + ".");
        }
        return value;
    }

    private static ApiException invalid(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_BOSS", message);
    }
}
