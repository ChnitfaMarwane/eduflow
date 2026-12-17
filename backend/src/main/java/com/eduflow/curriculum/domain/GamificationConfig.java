package com.eduflow.curriculum.domain;

/**
 * Instructor-controlled per-course gamification switches.
 * When enabled=false, the course runs in Simple Academic Mode.
 */
public record GamificationConfig(
        boolean enabled,
        boolean xpEnabled,
        boolean leaguesEnabled,
        boolean dailyQuestsEnabled,
        boolean badgesEnabled,
        boolean ambushQuestionsEnabled
) {
    public static GamificationConfig fullGame() {
        return new GamificationConfig(true, true, true, true, true, true);
    }

    public static GamificationConfig simpleAcademic() {
        return new GamificationConfig(false, false, false, false, false, false);
    }
}
