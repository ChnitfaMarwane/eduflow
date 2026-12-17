package com.eduflow.gamification.domain;

public enum RankTier {
    BRONZE(0),
    SILVER(500),
    GOLD(1500),
    DIAMOND(3500);

    private final long minXp;

    RankTier(long minXp) {
        this.minXp = minXp;
    }

    public long getMinXp() {
        return minXp;
    }

    public static RankTier fromXp(long xp) {
        if (xp >= DIAMOND.minXp) {
            return DIAMOND;
        }
        if (xp >= GOLD.minXp) {
            return GOLD;
        }
        if (xp >= SILVER.minXp) {
            return SILVER;
        }
        return BRONZE;
    }
}
