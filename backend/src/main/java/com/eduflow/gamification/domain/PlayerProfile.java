package com.eduflow.gamification.domain;

import com.eduflow.common.model.TenantAwareEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "player_profiles")
public class PlayerProfile extends TenantAwareEntity {

    @Column(name = "user_id", nullable = false, unique = true)
    private UUID userId;

    @Enumerated(EnumType.STRING)
    @Column(name = "ui_skin", nullable = false, length = 16)
    private UiSkin uiSkin = UiSkin.GAME;

    @Column(name = "xp", nullable = false)
    private long xp = 0L;

    @Column(name = "level", nullable = false)
    private int level = 1;

    @Enumerated(EnumType.STRING)
    @Column(name = "rank_tier", nullable = false, length = 16)
    private RankTier rankTier = RankTier.BRONZE;

    @Column(name = "avatar_id", nullable = false, length = 64)
    private String avatarId = "explorer-1";

    @Column(name = "coins", nullable = false)
    private int coins = 0;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "badges_json", nullable = false, columnDefinition = "jsonb")
    private String badgesJson = "[]";

    @Column(name = "last_daily_login_claim_date")
    private LocalDate lastDailyLoginClaimDate;

    @Column(name = "last_active_hour_claim_date")
    private LocalDate lastActiveHourClaimDate;

    @Column(name = "login_streak", nullable = false)
    private int loginStreak = 0;

    @Column(name = "longest_streak", nullable = false)
    private int longestStreak = 0;

    @Column(name = "cycle_day", nullable = false)
    private int cycleDay = 0;

    public UUID getUserId() {
        return userId;
    }

    public void setUserId(UUID userId) {
        this.userId = userId;
    }

    public UiSkin getUiSkin() {
        return uiSkin;
    }

    public void setUiSkin(UiSkin uiSkin) {
        this.uiSkin = uiSkin;
    }

    public long getXp() {
        return xp;
    }

    public void setXp(long xp) {
        this.xp = Math.max(0L, xp);
    }

    public int getLevel() {
        return level;
    }

    public void setLevel(int level) {
        this.level = Math.max(1, level);
    }

    public RankTier getRankTier() {
        return rankTier;
    }

    public void setRankTier(RankTier rankTier) {
        this.rankTier = rankTier;
    }

    public String getAvatarId() {
        return avatarId;
    }

    public void setAvatarId(String avatarId) {
        this.avatarId = avatarId;
    }

    public int getCoins() {
        return coins;
    }

    public void setCoins(int coins) {
        this.coins = Math.max(0, coins);
    }

    public String getBadgesJson() {
        return badgesJson;
    }

    public void setBadgesJson(String badgesJson) {
        this.badgesJson = badgesJson;
    }

    public LocalDate getLastDailyLoginClaimDate() {
        return lastDailyLoginClaimDate;
    }

    public void setLastDailyLoginClaimDate(LocalDate lastDailyLoginClaimDate) {
        this.lastDailyLoginClaimDate = lastDailyLoginClaimDate;
    }

    public LocalDate getLastActiveHourClaimDate() {
        return lastActiveHourClaimDate;
    }

    public void setLastActiveHourClaimDate(LocalDate lastActiveHourClaimDate) {
        this.lastActiveHourClaimDate = lastActiveHourClaimDate;
    }

    public int getLoginStreak() {
        return loginStreak;
    }

    public void setLoginStreak(int loginStreak) {
        this.loginStreak = Math.max(0, loginStreak);
    }

    public int getLongestStreak() {
        return longestStreak;
    }

    public void setLongestStreak(int longestStreak) {
        this.longestStreak = Math.max(0, longestStreak);
    }

    public int getCycleDay() {
        return cycleDay;
    }

    public void setCycleDay(int cycleDay) {
        this.cycleDay = Math.max(0, Math.min(7, cycleDay));
    }
}
