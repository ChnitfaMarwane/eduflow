package com.eduflow.gamification.domain;

import com.eduflow.common.model.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.UUID;

@Entity
@Table(name = "boss_encounters")
public class BossEncounter extends TenantAwareEntity {

    @Column(name = "course_id", nullable = false)
    private UUID courseId;

    @Column(name = "module_id")
    private UUID moduleId;

    @Enumerated(EnumType.STRING)
    @Column(name = "boss_type", nullable = false, length = 24)
    private BossType bossType = BossType.CHAPTER_BOSS;

    @Column(name = "title", nullable = false, length = 255)
    private String title;

    @Column(name = "subtitle", length = 255)
    private String subtitle;

    @Column(name = "theme_key", nullable = false, length = 64)
    private String themeKey = "citadel";

    @Column(name = "avatar_emoji", nullable = false, length = 16)
    private String avatarEmoji = "🐉";

    @Column(name = "max_hp", nullable = false)
    private int maxHp = 100;

    @Column(name = "pass_threshold_pct", nullable = false)
    private int passThresholdPct = 70;

    @Column(name = "xp_reward", nullable = false)
    private int xpReward = 150;

    @Column(name = "fast_track_bonus_xp", nullable = false)
    private int fastTrackBonusXp = 75;

    @Column(name = "coins_reward", nullable = false)
    private int coinsReward = 50;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "questions_json", nullable = false, columnDefinition = "jsonb")
    private String questionsJson = "[]";

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "ambush_questions_json", nullable = false, columnDefinition = "jsonb")
    private String ambushQuestionsJson = "[]";

    public UUID getCourseId() {
        return courseId;
    }

    public void setCourseId(UUID courseId) {
        this.courseId = courseId;
    }

    public UUID getModuleId() {
        return moduleId;
    }

    public void setModuleId(UUID moduleId) {
        this.moduleId = moduleId;
    }

    public BossType getBossType() {
        return bossType;
    }

    public void setBossType(BossType bossType) {
        this.bossType = bossType;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getSubtitle() {
        return subtitle;
    }

    public void setSubtitle(String subtitle) {
        this.subtitle = subtitle;
    }

    public String getThemeKey() {
        return themeKey;
    }

    public void setThemeKey(String themeKey) {
        this.themeKey = themeKey;
    }

    public String getAvatarEmoji() {
        return avatarEmoji;
    }

    public void setAvatarEmoji(String avatarEmoji) {
        this.avatarEmoji = avatarEmoji;
    }

    public int getMaxHp() {
        return maxHp;
    }

    public void setMaxHp(int maxHp) {
        this.maxHp = maxHp;
    }

    public int getPassThresholdPct() {
        return passThresholdPct;
    }

    public void setPassThresholdPct(int passThresholdPct) {
        this.passThresholdPct = passThresholdPct;
    }

    public int getXpReward() {
        return xpReward;
    }

    public void setXpReward(int xpReward) {
        this.xpReward = xpReward;
    }

    public int getFastTrackBonusXp() {
        return fastTrackBonusXp;
    }

    public void setFastTrackBonusXp(int fastTrackBonusXp) {
        this.fastTrackBonusXp = fastTrackBonusXp;
    }

    public int getCoinsReward() {
        return coinsReward;
    }

    public void setCoinsReward(int coinsReward) {
        this.coinsReward = coinsReward;
    }

    public String getQuestionsJson() {
        return questionsJson;
    }

    public void setQuestionsJson(String questionsJson) {
        this.questionsJson = questionsJson;
    }

    public String getAmbushQuestionsJson() {
        return ambushQuestionsJson;
    }

    public void setAmbushQuestionsJson(String ambushQuestionsJson) {
        this.ambushQuestionsJson = ambushQuestionsJson;
    }
}
